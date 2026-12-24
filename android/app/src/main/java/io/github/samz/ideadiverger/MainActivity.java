package io.github.samz.ideadiverger;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String HOME_URL = "https://" + ASSET_HOST + "/index.html";
    private static final int PAGE_COLOR = Color.rgb(242, 244, 237);
    private static final int CLIPBOARD_LIMIT = 128 * 1024;
    private static final String CONTENT_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; "
            + "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

    private WebView webView;

    @Override
    @SuppressLint("SetJavaScriptEnabled") // Required for the bundled rule engine; no remote pages are loaded.
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(PAGE_COLOR);
        if (Build.VERSION.SDK_INT >= 35) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                int lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(lightBars, lightBars);
            }
            root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
                Insets padding = windowInsets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        webView = new WebView(this);
        webView.setBackgroundColor(PAGE_COLOR);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true);
        } else {
            WebView.setWebContentsDebuggingEnabled(false);
        }
        // Only the bundled document can run scripts in this WebView. There is
        // no INTERNET permission, and the bridge only writes to the clipboard.
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return localResponse(request);
            }
        });
        webView.addJavascriptInterface(new AndroidClipboard(), "AndroidClipboard");
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        webView.loadUrl(HOME_URL);
    }

    private WebResourceResponse localResponse(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!"GET".equals(request.getMethod()) || !"https".equals(uri.getScheme())
                || !ASSET_HOST.equals(uri.getEncodedAuthority()) || uri.getEncodedQuery() != null) {
            return emptyResponse(403, "Forbidden");
        }
        String path = uri.getEncodedPath();
        if (path == null) return emptyResponse(404, "Not Found");
        String mime = switch (path) {
            case "/index.html" -> "text/html";
            case "/styles.css" -> "text/css";
            case "/app.js", "/platform.js", "/diverge.js", "/metric-editor.js" -> "text/javascript";
            default -> null;
        };
        if (mime == null) return emptyResponse(404, "Not Found");
        try {
            Map<String, String> headers = new HashMap<>();
            headers.put("Content-Security-Policy", CONTENT_POLICY);
            headers.put("X-Content-Type-Options", "nosniff");
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, getAssets().open(path.substring(1)));
        } catch (IOException missingAsset) {
            return emptyResponse(404, "Not Found");
        }
    }

    private static WebResourceResponse emptyResponse(int code, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", code, reason,
                java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    public final class AndroidClipboard {
        @JavascriptInterface
        public boolean copy(String text) {
            if (text == null || text.length() > CLIPBOARD_LIMIT || text.trim().isEmpty()) return false;
            ClipboardManager clipboard = getSystemService(ClipboardManager.class);
            if (clipboard == null) return false;
            try {
                clipboard.setPrimaryClip(ClipData.newPlainText(getString(R.string.clipboard_label), text));
                return true;
            } catch (SecurityException clipboardDenied) {
                return false;
            }
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidClipboard");
            ((ViewGroup) webView.getParent()).removeView(webView);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
