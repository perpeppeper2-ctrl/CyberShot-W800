package com.cybershot.w800;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Native Android helpers for CyberShot W800: device info, camera permission,
 * system camera fallback, gallery picker and MediaStore saves.
 */
@CapacitorPlugin(
    name = "CyberShotNative",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }),
        @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class CyberShotNativePlugin extends Plugin {

    private static final int MAX_PICK_BYTES = 60 * 1024 * 1024;
    private static final int MAX_CAPTURE_BYTES = 40 * 1024 * 1024;
    private static final String ALBUM_DIR = "CyberShotW800";

    private File pendingCaptureFile;

    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("manufacturer", Build.MANUFACTURER);
        ret.put("model", Build.MODEL);
        ret.put("release", Build.VERSION.RELEASE);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        try {
            PackageInfo info = getContext()
                .getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            ret.put("appVersion", info.versionName);
        } catch (Exception ignored) {
            // Version name is informational only.
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void checkCameraPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("camera") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestCameraPermission(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("camera", call, "cameraPermissionCallback");
    }

    @PermissionCallback
    private void cameraPermissionCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("camera") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void takePhoto(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "capturePermissionCallback");
            return;
        }
        launchSystemCamera(call);
    }

    @PermissionCallback
    private void capturePermissionCallback(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            launchSystemCamera(call);
        } else {
            call.reject("Camera permission is required to take a photo");
        }
    }

    private void launchSystemCamera(PluginCall call) {
        try {
            File dir = new File(getContext().getCacheDir(), "captures");
            if (!dir.exists() && !dir.mkdirs()) {
                throw new IOException("Cannot create capture directory");
            }
            pendingCaptureFile = new File(dir, "CyberShot-W800-" + System.currentTimeMillis() + ".jpg");
            Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                pendingCaptureFile
            );
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, uri);
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.setClipData(ClipData.newRawUri("photo", uri));
            startActivityForResult(call, intent, "captureResult");
        } catch (Exception error) {
            pendingCaptureFile = null;
            call.reject("Unable to open the camera app: " + error.getMessage());
        }
    }

    @ActivityCallback
    private void captureResult(PluginCall call, ActivityResult result) {
        File file = pendingCaptureFile;
        pendingCaptureFile = null;
        if (call == null) {
            deleteQuietly(file);
            return;
        }
        if (result == null || result.getResultCode() != Activity.RESULT_OK || file == null || !file.exists() || file.length() == 0) {
            deleteQuietly(file);
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        try {
            byte[] bytes = readFile(file, MAX_CAPTURE_BYTES);
            JSObject ret = new JSObject();
            ret.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
            ret.put("mimeType", "image/jpeg");
            ret.put("fileName", file.getName());
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Unable to read the captured photo: " + error.getMessage());
        } finally {
            deleteQuietly(file);
        }
    }

    @PluginMethod
    public void pickPhoto(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/*");
        startActivityForResult(call, intent, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        try {
            ContentResolver resolver = getContext().getContentResolver();
            String mimeType = resolver.getType(uri);
            if (mimeType == null || mimeType.isEmpty()) mimeType = "image/jpeg";
            if (!mimeType.startsWith("image/")) {
                call.reject("Selected file is not an image");
                return;
            }
            String displayName = queryDisplayName(resolver, uri);
            byte[] bytes;
            try (InputStream in = resolver.openInputStream(uri)) {
                if (in == null) throw new IOException("Cannot open selected image");
                bytes = readAll(in, MAX_PICK_BYTES);
            }
            JSObject ret = new JSObject();
            ret.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
            ret.put("mimeType", mimeType);
            ret.put("fileName", displayName != null ? displayName : "Imported-" + System.currentTimeMillis() + ".jpg");
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Unable to read the selected image: " + error.getMessage());
        }
    }

    @PluginMethod
    public void savePhoto(PluginCall call) {
        String base64 = call.getString("base64");
        if (base64 == null || base64.isEmpty()) {
            call.reject("Missing image data");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storagePermissionCallback");
            return;
        }
        savePhotoInternal(call);
    }

    @PermissionCallback
    private void storagePermissionCallback(PluginCall call) {
        savePhotoInternal(call);
    }

    private void savePhotoInternal(PluginCall call) {
        String base64 = call.getString("base64");
        if (base64 == null || base64.isEmpty()) {
            call.reject("Missing image data");
            return;
        }
        String fileName = sanitizeFileName(call.getString("fileName"));
        String mimeType = call.getString("mimeType", "image/jpeg");
        if (mimeType == null || !mimeType.startsWith("image/")) mimeType = "image/jpeg";
        byte[] data;
        try {
            data = Base64.decode(base64, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("Invalid image data");
            return;
        }
        if (data.length == 0) {
            call.reject("Empty image data");
            return;
        }
        try {
            JSObject ret = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? saveWithMediaStore(data, fileName, mimeType)
                : saveLegacy(data, fileName, mimeType);
            ret.put("saved", true);
            call.resolve(ret);
        } catch (Exception error) {
            call.reject("Unable to save photo: " + error.getMessage());
        }
    }

    private JSObject saveWithMediaStore(byte[] data, String fileName, String mimeType) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + ALBUM_DIR);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri collection = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
        Uri uri = resolver.insert(collection, values);
        if (uri == null) throw new IOException("MediaStore insert failed");
        try {
            try (OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) throw new IOException("Cannot open output stream");
                out.write(data);
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, done, null, null);
        } catch (Exception error) {
            try {
                resolver.delete(uri, null, null);
            } catch (Exception ignored) {
                // Best-effort cleanup of the pending row.
            }
            throw new IOException(error.getMessage());
        }
        JSObject ret = new JSObject();
        ret.put("uri", uri.toString());
        ret.put("location", "Pictures/" + ALBUM_DIR);
        return ret;
    }

    @SuppressWarnings("deprecation")
    private JSObject saveLegacy(byte[] data, String fileName, String mimeType) throws IOException {
        File pictures = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
        File dir = new File(pictures, ALBUM_DIR);
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("Cannot create pictures folder");
        File outFile = uniqueFile(dir, fileName);
        try (FileOutputStream out = new FileOutputStream(outFile)) {
            out.write(data);
        }
        MediaScannerConnection.scanFile(
            getContext(),
            new String[] { outFile.getAbsolutePath() },
            new String[] { mimeType },
            null
        );
        JSObject ret = new JSObject();
        ret.put("uri", Uri.fromFile(outFile).toString());
        ret.put("location", "Pictures/" + ALBUM_DIR);
        return ret;
    }

    private static File uniqueFile(File dir, String fileName) {
        File candidate = new File(dir, fileName);
        if (!candidate.exists()) return candidate;
        int dot = fileName.lastIndexOf('.');
        String base = dot > 0 ? fileName.substring(0, dot) : fileName;
        String ext = dot > 0 ? fileName.substring(dot) : "";
        for (int i = 1; i < 10000; i++) {
            candidate = new File(dir, base + "-" + i + ext);
            if (!candidate.exists()) return candidate;
        }
        return new File(dir, base + "-" + System.currentTimeMillis() + ext);
    }

    private static String sanitizeFileName(String input) {
        String name = input == null ? "" : input;
        name = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").replaceAll("^[.\\s]+", "").trim();
        if (name.length() > 80) name = name.substring(0, 80);
        if (name.isEmpty() || name.equals(".") || name.equals("..")) {
            name = "CyberShot-W800-" + System.currentTimeMillis() + ".jpg";
        }
        return name;
    }

    private static String queryDisplayName(ContentResolver resolver, Uri uri) {
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) return cursor.getString(index);
            }
        } catch (Exception ignored) {
            // Fall back to a generated name.
        }
        return null;
    }

    private static byte[] readFile(File file, int maxBytes) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            return readAll(in, maxBytes);
        }
    }

    private static byte[] readAll(InputStream in, int maxBytes) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[64 * 1024];
        int total = 0;
        int read;
        while ((read = in.read(buffer)) != -1) {
            total += read;
            if (total > maxBytes) throw new IOException("File is too large");
            out.write(buffer, 0, read);
        }
        return out.toByteArray();
    }

    private static void deleteQuietly(File file) {
        if (file != null && file.exists()) {
            // Best-effort cleanup of the temporary capture file.
            file.delete();
        }
    }
}
