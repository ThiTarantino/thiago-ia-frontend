package com.thiago.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yausername.ffmpeg.FFmpeg;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLRequest;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "YtDlp")
public class YtDlpPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private boolean ready = false;

    private void prepare() throws Exception {
        if (ready) return;
        YoutubeDL.getInstance().init(getContext());
        FFmpeg.getInstance().init(getContext());
        try {
            // o yt-dlp embutido envelhece rápido
            YoutubeDL.getInstance().updateYoutubeDL(getContext(), YoutubeDL.UpdateChannel._STABLE);
        } catch (Exception e) {
            android.util.Log.w("YtDlp", "Não atualizou o yt-dlp", e);
        }
        ready = true;
    }

    @PluginMethod
    public void clear(PluginCall call) {
        deleteFiles();
        call.resolve();
    }

    private void deleteFiles() {
        File[] files = new File(getContext().getCacheDir(), "ytdlp").listFiles();
        if (files != null) for (File f : files) f.delete();
    }

    @PluginMethod
    public void download(PluginCall call) {
        String videoId = call.getString("videoId");
        if (videoId == null || !videoId.matches("[a-zA-Z0-9_-]{11}")) {
            call.reject("videoId inválido");
            return;
        }

        executor.execute(() -> {
            try {
                prepare();

                File dir = new File(getContext().getCacheDir(), "ytdlp");
                dir.mkdirs();
                deleteFiles();
                File output = new File(dir, videoId + ".mp3");

                YoutubeDLRequest request =
                        new YoutubeDLRequest("https://www.youtube.com/watch?v=" + videoId);
                request.addOption("--no-playlist");
                request.addOption("-f", "bestaudio");
                request.addOption("-x");
                request.addOption("--audio-format", "mp3");
                request.addOption("-o", new File(dir, videoId + ".%(ext)s").getAbsolutePath());
                YoutubeDL.getInstance().execute(request);

                if (!output.exists()) {
                    call.reject("O arquivo não foi gerado");
                    return;
                }
                JSObject result = new JSObject();
                result.put("path", output.getAbsolutePath());
                call.resolve(result);
            } catch (Exception e) {
                call.reject("yt-dlp falhou: " + e.getMessage());
            }
        });
    }
}