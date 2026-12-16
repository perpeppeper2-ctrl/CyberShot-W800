package com.cybershot.w800;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CyberShotNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
