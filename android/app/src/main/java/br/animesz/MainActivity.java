package br.animesz;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;

/** Abre o site Animes Z em tela cheia. O modo sem internet é feito pelo sw.js do próprio site. */
public class MainActivity extends Activity {
    private static final String HOST = "andregoomes2007-byte.github.io";
    private static final String SITE = "https://" + HOST + "/AVG-ANIMES/";
    private WebView web;
    private ValueCallback<Uri[]> arquivo;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUserAgentString(s.getUserAgentString() + " AnimesZApp");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (HOST.equals(r.getUrl().getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadData("<body style='background:%230B0D12;color:white;font:18px sans-serif;padding:24px'>"
                        + "Abra o app uma vez com internet.</body>", "text/html; charset=utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (arquivo != null) arquivo.onReceiveValue(null);
                arquivo = cb;
                try { startActivityForResult(p.createIntent(), 1); }
                catch (Exception e) { arquivo = null; return false; }
                return true;
            }
        });
        web.loadUrl(SITE);
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == 1 && arquivo != null) {
            arquivo.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            arquivo = null;
        }
    }

    /** O botão voltar fecha a janela aberta no site; sem janela aberta, sai do app. */
    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){if(!document.querySelector('.overlay.open'))return false;"
                + "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return true})()",
                r -> { if (!"true".equals(r)) finish(); });
    }
}
