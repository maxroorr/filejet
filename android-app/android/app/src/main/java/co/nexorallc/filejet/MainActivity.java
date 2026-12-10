package co.nexorallc.filejet;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(OfflineHotspotPlugin.class);
        registerPlugin(NativeSendPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
