package bf.mychord.app;

import android.graphics.Color;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.DisplayCutoutCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

/**
 * MyChord occupe tout l'écran : il dessine sous la barre d'état, jusque dans l'encoche de la caméra,
 * et sous la barre de navigation. Les marges du système (en px CSS) et la position de l'encoche sont
 * transmises à la page, qui place son en-tête, sa barre du bas et le lecteur en conséquence.
 * Le défilement ne s'étire plus en bout de page.
 */
public class MainActivity extends BridgeActivity {

    private volatile String insetsJson = "{}";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        final WebView webView = getBridge().getWebView();
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.addJavascriptInterface(new InsetsBridge(), "MyChordInsets");

        ViewCompat.setOnApplyWindowInsetsListener(webView, (view, insets) -> {
            float density = getResources().getDisplayMetrics().density;
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;

            // Le clavier raccourcit la page (comme adjustResize, qui ne joue plus en plein écran).
            ViewGroup.LayoutParams params = view.getLayoutParams();
            if (params instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams margins = (ViewGroup.MarginLayoutParams) params;
                if (margins.bottomMargin != ime) {
                    margins.bottomMargin = ime;
                    view.setLayoutParams(margins);
                }
            }

            // Encoche de la caméra en haut de l'écran : centre, largeur, hauteur.
            String cutout = "null";
            DisplayCutoutCompat displayCutout = insets.getDisplayCutout();
            if (displayCutout != null) {
                for (Rect r : displayCutout.getBoundingRects()) {
                    if (r.top <= 4 && r.height() > 0 && r.width() < view.getWidth() * 0.6f) {
                        cutout = String.format(Locale.ROOT, "{\"x\":%.1f,\"y\":%.1f,\"w\":%.1f,\"h\":%.1f}",
                            r.exactCenterX() / density, r.top / density, r.width() / density, r.height() / density);
                        break;
                    }
                }
            }

            insetsJson = String.format(Locale.ROOT,
                "{\"top\":%.1f,\"right\":%.1f,\"bottom\":%.1f,\"left\":%.1f,\"keyboard\":%s,\"cutout\":%s}",
                bars.top / density, bars.right / density, ime > 0 ? 0f : bars.bottom / density, bars.left / density,
                ime > 0 ? "true" : "false", cutout);
            final String script = "window.__mcInsets&&window.__mcInsets(" + insetsJson + ")";
            view.post(() -> webView.evaluateJavascript(script, null));
            return insets;
        });
        ViewCompat.requestApplyInsets(webView);
    }

    /** Lu par la page au démarrage, avant que le premier événement d'encarts n'arrive. */
    private class InsetsBridge {
        @JavascriptInterface
        public String get() {
            return insetsJson;
        }

        /** Icônes sombres dans les barres du système quand l'application est en thème clair. */
        @JavascriptInterface
        public void setDarkIcons(final boolean dark) {
            runOnUiThread(() -> {
                WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
                controller.setAppearanceLightStatusBars(dark);
                controller.setAppearanceLightNavigationBars(dark);
            });
        }
    }
}
