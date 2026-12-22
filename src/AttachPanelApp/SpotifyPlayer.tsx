import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { MediaSession } from "@capgo/capacitor-media-session";
import {
  type Track,
  TRACKS,
  resolveAudioSrc,
  resolveCoverSrc,
  trackColor,
  fmtSec,
} from "./spotify/tracks";
import {
  IcoPlay,
  IcoPause,
  IcoPrev,
  IcoNext,
  IcoShuffle,
  IcoRepeat,
  IcoVol,
  IcoClose,
  IcoMenu,
  IcoMusic,
  IcoSearch,
  IcoPlus,
  IcoTrash,
} from "./spotify/icons";
import { S } from "./spotify/styles";
import { Capacitor, registerPlugin } from "@capacitor/core";

const YtDlp = registerPlugin<{
  download(o: { videoId: string }): Promise<{ path: string }>;
  clear(): Promise<void>;
}>("YtDlp");

const API_BASE = "https://thiago-ia-backend.onrender.com";

type YtResult = {
  id: string;
  title: string;
  artist?: string;
  uploader?: string;
  duration?: number | string;
  thumbnail?: string;
  url?: string;
};

type Props = { onClose?: () => void };

export default function SpotifyPlayer({ onClose }: Props) {
  const [remoteTracks, setRemoteTracks] = useState<Track[]>([]);
  const [currentId, setCurrentId]       = useState<number | null>(null);
  const [playing, setPlaying]           = useState(false);
  const [progress, setProgress]         = useState(0);
  const [volume, setVolume]             = useState(0.8);
  const [shuffle, setShuffle]           = useState(false);
  const [repeat, setRepeat]             = useState(false);
  const [search, setSearch]             = useState("");
  const [sidebarOpen, setSidebarOpen]   = useState(false);
  const [artistFilter, setArtistFilter] = useState<string | null>(null);
  const [artistSearch, setArtistSearch] = useState("");
  const [playedIds, setPlayedIds]       = useState<Set<number>>(new Set());

  // ── Modal de busca/download do YouTube ────────────────────────────────────
  const [ytOpen, setYtOpen]             = useState(false);
  const [ytQuery, setYtQuery]           = useState("");
  const [ytResults, setYtResults]       = useState<YtResult[]>([]);
  const [ytSearching, setYtSearching]   = useState(false);
  const [ytDownloadingId, setYtDownloadingId] = useState<string | null>(null);
  const [ytError, setYtError]           = useState<string | null>(null);
  const [deletingId, setDeletingId]     = useState<number | null>(null);

  // ── Upload direto de .mp3 ───────────────────────────────────────────────
  const [uploadFile, setUploadFile]       = useState<File | null>(null);
  const [uploadTitle, setUploadTitle]     = useState("");
  const [uploadArtist, setUploadArtist]   = useState("");
  const [uploading, setUploading]       = useState(false);

  const audioRef = useRef<HTMLAudioElement>(null);

  // Músicas novas do R2 aparecem no topo, seguidas pelas locais
  const allTracks = useMemo(() => {
    const remoteIds = new Set(remoteTracks.map(t => t.id));
    const localFiltered = TRACKS.filter(t => !remoteIds.has(t.id));
    return [...remoteTracks, ...localFiltered];
  }, [remoteTracks]);

  const artistList = useMemo(() => {
    const map = new Map<string, { name: string; count: number; color: string }>();
    allTracks.forEach(t => {
      const existing = map.get(t.artist);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(t.artist, { name: t.artist, count: 1, color: trackColor(t) });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [allTracks]);

  const currentTrack = allTracks.find(t => t.id === currentId) ?? null;
  const accentColor  = currentTrack ? trackColor(currentTrack) : "#8b5cf6";

  // ── Carregar músicas do backend (R2) ──────────────────────────────────────
  const fetchRemoteTracks = useCallback(async () => {
    let erro = "";
    for (let tentativa = 1; tentativa <= 5; tentativa++) {
      try {
        const res = await fetch(`${API_BASE}/music/tracks`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!Array.isArray(data.tracks)) throw new Error("Resposta inválida");
        setRemoteTracks(data.tracks);
        return;
      } catch (err: any) {
        erro = err?.message || "sem conexão";
        if (tentativa < 5) await new Promise(r => setTimeout(r, 8000));
      }
    }
    alert(`Não consegui atualizar as músicas online: ${erro}`);
  }, []);

  useEffect(() => {
    fetchRemoteTracks();
  }, [fetchRemoteTracks]);

  // ── Buscar no YouTube ─────────────────────────────────────────────────────
  const handleYtSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = ytQuery.trim();
    if (!q) return;
    setYtSearching(true);
    setYtError(null);
    setYtResults([]);
    try {
      const res = await fetch(`${API_BASE}/music/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error("Erro ao pesquisar no YouTube.");
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.results ?? [];
      setYtResults(list);
      if (!list.length) setYtError("Nenhum resultado encontrado.");
    } catch (err: any) {
      setYtError(err?.message || "Falha ao conectar no servidor (tente novamente em alguns segundos).");
    } finally {
      setYtSearching(false);
    }
  };

  // ── Baixar no celular e enviar para o R2 ──────────────────────────────────
  const handleYtDownload = async (item: YtResult) => {
    setYtDownloadingId(item.id);
    setYtError(null);
    try {
      if (Capacitor.getPlatform() !== "android") {
        throw new Error("Download só no app Android.");
      }

      const { path } = await YtDlp.download({ videoId: item.id });
      const blob = await (await fetch(Capacitor.convertFileSrc(path))).blob();

      const formData = new FormData();
      formData.append("file", blob, `${item.id}.mp3`);
      formData.append("title", item.title);
      formData.append("artist", item.artist || item.uploader || "Desconhecido");
      formData.append("album", "YouTube");

      const res = await fetch(`${API_BASE}/music/upload`, { method: "POST", body: formData });
      if (!res.ok) throw new Error("Erro ao enviar para o servidor.");
      await YtDlp.clear();

      await fetchRemoteTracks();
      setYtOpen(false);
      setYtQuery("");
      setYtResults([]);
    } catch (err: any) {
      setYtError(err?.message || "Erro ao baixar música.");
    } finally {
      setYtDownloadingId(null);
    }
  };

  // ── Upload direto de .mp3 ───────────────────────────────────────────────
  const handleMp3Upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setYtError("Selecione um arquivo .mp3.");
      return;
    }

    setUploading(true);
    setYtError(null);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("title", uploadTitle.trim() || uploadFile.name.replace(/\.mp3$/i, ""));
      formData.append("artist", uploadArtist.trim() || "Desconhecido");
      formData.append("album", "Upload");

      const res = await fetch(`${API_BASE}/music/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Erro ao enviar MP3.");
      }

      const data = await res.json();
      const newTrack: Track | undefined = data.track;
      if (newTrack) {
        setRemoteTracks(prev => [newTrack, ...prev.filter(t => t.id !== newTrack.id)]);
      } else {
        await fetchRemoteTracks();
      }

      setUploadFile(null);
      setUploadTitle("");
      setUploadArtist("");
      setYtOpen(false);
    } catch (err: any) {
      setYtError(err?.message || "Falha ao enviar o MP3.");
    } finally {
      setUploading(false);
    }
  };

  // ── Deletar música ────────────────────────────────────────────────────────
  const handleDeleteTrack = async (e: React.MouseEvent, track: Track) => {
    e.stopPropagation();
    const ok = window.confirm(`Apagar "${track.title}"?`);
    if (!ok) return;

    setDeletingId(track.id);
    try {
      const res = await fetch(`${API_BASE}/music/${track.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao deletar música.");
      setRemoteTracks(prev => prev.filter(t => t.id !== track.id));
      if (currentId === track.id) {
        setPlaying(false);
        setCurrentId(null);
      }
    } catch {
      alert("Não foi possível deletar essa música agora.");
    } finally {
      setDeletingId(null);
    }
  };

  // ── filtering ─────────────────────────────────────────────────────────────
  const filtered = allTracks.filter(t => {
    const q = search.toLowerCase();
    const matchSearch = !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.album.toLowerCase().includes(q);
    const matchArtist = !artistFilter || t.artist.toLowerCase().includes(artistFilter.toLowerCase());
    return matchSearch && matchArtist;
  });

  const filteredArtists = artistList.filter(a =>
    !artistSearch || a.name.toLowerCase().includes(artistSearch.toLowerCase())
  );

  // ── audio ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    const resolvedSrc = resolveAudioSrc(currentTrack.src);
    if (audio.src !== resolvedSrc) {
      audio.src = resolvedSrc;
      audio.load();
    }
    setProgress(0);
  }, [currentId]); // eslint-disable-line

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [playing, currentId]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const onTimeUpdate = () => {
    const a = audioRef.current;
    if (!a || !a.duration) return;
    setProgress(a.currentTime / a.duration);
  };

  const playNext = useCallback(() => {
    if (!filtered.length) return;
    if (repeat && currentId !== null) {
      const a = audioRef.current;
      if (a) { a.currentTime = 0; a.play().catch(() => {}); }
      return;
    }
    if (shuffle) {
      const pool = filtered.map(t => t.id);
      const remaining = pool.filter(id => id !== currentId && !playedIds.has(id));
      const candidates = remaining.length ? remaining : pool.filter(id => id !== currentId);
      if (!candidates.length) return;
      const nextId = candidates[Math.floor(Math.random() * candidates.length)];
      setPlayedIds(prev => new Set([...prev, nextId]));
      setCurrentId(nextId);
    } else {
      const idx = filtered.findIndex(t => t.id === currentId);
      const next = filtered[(idx + 1) % filtered.length];
      setCurrentId(next.id);
    }
    setPlaying(true);
  }, [currentId, shuffle, repeat, playedIds, filtered]);

  const playPrev = () => {
    const idx = filtered.findIndex(t => t.id === currentId);
    if (idx <= 0) return;
    setCurrentId(filtered[idx - 1].id);
    setPlaying(true);
  };

  // capa e título: envia só quando a música muda
  useEffect(() => {
    if (!currentTrack) return;
    MediaSession.setMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork: [{ src: resolveCoverSrc(currentTrack.cover), sizes: "512x512", type: "image/jpeg" }],
    });
  }, [currentTrack?.id, currentTrack?.cover]); // eslint-disable-line

  // botões do carro e da tela bloqueada: registra uma vez só
  const controlsRef = useRef({ playPrev, playNext });
  controlsRef.current = { playPrev, playNext };

  useEffect(() => {
    MediaSession.setActionHandler({ action: "play" }, () => setPlaying(true));
    MediaSession.setActionHandler({ action: "pause" }, () => setPlaying(false));
    MediaSession.setActionHandler({ action: "previoustrack" }, () => controlsRef.current.playPrev());
    MediaSession.setActionHandler({ action: "nexttrack" }, () => controlsRef.current.playNext());
  }, []);

  useEffect(() => {
    MediaSession.setPlaybackState({ playbackState: playing ? "playing" : "paused" });
  }, [playing]);

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audioRef.current;
    if (!a || !a.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * a.duration;
  };

  const selectTrack = (t: Track) => {
    if (t.id === currentId) { setPlaying(p => !p); return; }
    setCurrentId(t.id);
    setPlaying(true);
    setPlayedIds(new Set([t.id]));
  };

  const handlePlayShuffle = () => {
    const pool = filtered.length ? filtered : allTracks;
    if (!pool.length) return;
    setShuffle(true);
    const firstTrack = pool[Math.floor(Math.random() * pool.length)];
    setPlayedIds(new Set([firstTrack.id]));
    setCurrentId(firstTrack.id);
    setPlaying(true);
  };

  const handlePlayInOrder = () => {
    setShuffle(false);
    setPlayedIds(new Set());
    const pool = filtered.length ? filtered : allTracks;
    if (!pool.length) return;
    if (!currentId || !filtered.find(t => t.id === currentId)) {
      setCurrentId(pool[0].id);
      setPlaying(true);
    } else {
      setPlaying(p => !p);
    }
  };

  const toggleShuffle = () => {
    setShuffle(s => { if (!s) setPlayedIds(currentId ? new Set([currentId]) : new Set()); return !s; });
  };

  const handleArtistFilter = (name: string | null) => {
    setArtistFilter(name);
    setSidebarOpen(false);
  };

  const formatYtDuration = (d?: number | string) => {
    if (typeof d === "number" && !Number.isNaN(d)) return fmtSec(d);
    if (typeof d === "string") return d;
    return "";
  };

  const bannerBg = `linear-gradient(180deg, #0d0d0d 0%, ${accentColor}28 55%, ${accentColor}55 100%)`;

  return (
    <div style={S.root}>
      <audio ref={audioRef} onTimeUpdate={onTimeUpdate} onEnded={playNext} preload="auto" />

      {sidebarOpen && <div style={S.overlay} onClick={() => setSidebarOpen(false)} />}

      {/* ─── SIDEBAR: filtro por artista ─────────────────────────────────── */}
      <aside style={{ ...S.sidebar, bottom: currentTrack ? 90 : 0, transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)" }}>
        <div style={S.sideTop}>
          <div style={S.sideLogo}>
            <div style={{ ...S.sideLogoIcon, background: accentColor }}><IcoMusic /></div>
            <span style={S.sideLogoText}>MusicPlayer</span>
          </div>
          <button style={S.sairBtn} onClick={onClose}>Sair</button>
          <button style={S.iconBtn} onClick={() => setSidebarOpen(false)}><IcoClose /></button>
        </div>

        <div style={S.sideSearchWrap}>
          <span style={{ color: "#555", display: "flex" }}><IcoSearch /></span>
          <input
            style={S.sideSearchInput}
            placeholder="Buscar artista..."
            value={artistSearch}
            onChange={e => setArtistSearch(e.target.value)}
          />
        </div>

        <div style={S.sideLabel}>FILTRAR POR ARTISTA</div>

        <div
          style={{ ...S.artistRow, borderLeft: `3px solid ${artistFilter === null ? accentColor : "transparent"}`, background: artistFilter === null ? `${accentColor}14` : "transparent" }}
          onClick={() => handleArtistFilter(null)}
        >
          <div style={{ ...S.artistDot, background: accentColor }} />
          <span style={{ ...S.artistName, color: artistFilter === null ? "#fff" : "#999", fontWeight: artistFilter === null ? 600 : 400 }}>
            Todas as músicas
          </span>
          <span style={S.artistBadge}>{allTracks.length}</span>
        </div>

        <div style={{ flex: 1, overflowY: "auto" as const }}>
          {filteredArtists.map(a => (
            <div
              key={a.name}
              style={{ ...S.artistRow, borderLeft: `3px solid ${artistFilter === a.name ? a.color : "transparent"}`, background: artistFilter === a.name ? `${a.color}14` : "transparent" }}
              onClick={() => handleArtistFilter(a.name)}
            >
              <div style={{ ...S.artistDot, background: a.color }} />
              <span style={{ ...S.artistName, color: artistFilter === a.name ? "#fff" : "#888", fontWeight: artistFilter === a.name ? 600 : 400 }}>
                {a.name}
              </span>
              <span style={S.artistBadge}>{a.count}</span>
            </div>
          ))}
        </div>
      </aside>

      {/* ─── MAIN ────────────────────────────────────────────────────────── */}
      <main style={{ ...S.main, marginBottom: currentTrack ? 90 : 0 }}>
        {/* topbar */}
        <div style={S.topBar}>
          <button style={S.menuBtn} onClick={() => setSidebarOpen(true)} title="Filtrar artistas">
            <IcoMenu />
          </button>
          <div style={S.searchBox}>
            <span style={{ color: "#555", display: "flex", flexShrink: 0 }}><IcoSearch /></span>
            <input
              style={S.searchInput}
              placeholder="Buscar música, artista ou álbum..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button style={{ ...S.iconBtn, color: "#555" }} onClick={() => setSearch("")}><IcoClose /></button>
            )}
          </div>
          <button
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              border: "none",
              background: accentColor,
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
              marginLeft: 8,
            }}
            onClick={() => { setYtOpen(true); setYtError(null); }}
            title="Adicionar música"
          >
            <IcoPlus />
          </button>
        </div>

        {/* BANNER */}
        <div style={{ ...S.banner, background: bannerBg }}>
          <div style={S.bannerArt}>
            <img
              key={currentTrack ? currentTrack.id : "default"}
              src={currentTrack ? resolveCoverSrc(currentTrack.cover) : resolveCoverSrc("/capas/capa_padrao.jpg")}
              style={{ width: "100%", height: "100%", objectFit: "cover" as const, borderRadius: 10 }}
              alt=""
              onError={e => { (e.target as HTMLImageElement).src = resolveCoverSrc("/capas/capa_padrao.jpg"); }}
            />
          </div>
          <div style={S.bannerMeta}>
            <span style={S.bannerTag}>PLAYLIST PESSOAL</span>
            <h1 style={S.bannerTitle}>{artistFilter ?? "Minhas Músicas"}</h1>
            <span style={S.bannerCount}>
              {filtered.length} músicas
              {artistFilter && (
                <span style={S.clearBtn} onClick={() => setArtistFilter(null)}>✕ limpar</span>
              )}
            </span>
          </div>
        </div>

        {/* ACTION BAR */}
        <div style={S.actionBar}>
          <div style={{ flex: 1 }} />
          <button
            style={{ ...S.actionShuffle, color: shuffle ? accentColor : "#888", borderColor: shuffle ? accentColor : "#2a2a2a", marginRight: 10 }}
            onClick={handlePlayShuffle}
            title="Aleatório"
          >
            <IcoShuffle />
            <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: 0.3 }}>Aleatório</span>
          </button>

          <button
            style={{ ...S.actionPlay, background: accentColor }}
            onClick={handlePlayInOrder}
            title="Reproduzir"
          >
            {playing && !shuffle ? <IcoPause /> : <IcoPlay />}
          </button>
        </div>

        {/* table header */}
        <div style={S.tableHead}>
          <span style={{ width: 42, textAlign: "center" as const }}>#</span>
          <span style={{ flex: 2 }}>TÍTULO</span>
          <span className="hide-sm" style={{ flex: 1.5 }}>ARTISTA</span>
          <span className="hide-md" style={{ flex: 1.5 }}>ÁLBUM</span>
          <span style={{ width: 52, textAlign: "right" as const }}>⏱</span>
          <span style={{ width: 36 }} />
        </div>

        {/* track list */}
        <div style={S.list}>
          {filtered.length === 0 ? (
            <div style={S.empty}>
              <IcoMusic /><span style={{ color: "#444", fontSize: 14 }}>Nenhuma música encontrada</span>
            </div>
          ) : filtered.map((t, i) => {
            const active = t.id === currentId;
            const col    = trackColor(t);
            const isRemote = remoteTracks.some(r => r.id === t.id);
            return (
              <div
                key={t.id}
                style={{ ...S.row, background: active ? `${col}12` : "transparent", borderLeft: `3px solid ${active ? col : "transparent"}` }}
                onClick={() => selectTrack(t)}
              >
                <span style={{ width: 42, textAlign: "center" as const, color: active ? col : "#444", fontSize: active && playing ? 16 : 12, fontWeight: 700 }}>
                  {active && playing ? "♫" : i + 1}
                </span>
                <div style={{ flex: 2, display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <div style={{ ...S.thumb, background: `${col}22` }}>
                    <img src={resolveCoverSrc(t.cover)} style={{ width: "100%", height: "100%", objectFit: "cover" as const, borderRadius: 4 }} alt="" onError={e => { (e.target as HTMLImageElement).src = resolveCoverSrc("/capas/capa_padrao.jpg"); }} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ color: active ? col : "#e0e0e0", fontWeight: active ? 700 : 500, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{t.title}</div>
                    <div style={{ color: "#666", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{t.artist}</div>
                  </div>
                </div>
                <span className="hide-sm" style={{ flex: 1.5, color: "#777", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const, paddingRight: 8 }}>{t.artist}</span>
                <span className="hide-md" style={{ flex: 1.5, color: "#4a4a4a", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{t.album}</span>
                <span style={{ width: 52, textAlign: "right" as const, color: "#555", fontSize: 12 }}>{t.duration}</span>
                <div style={{ width: 36, display: "flex", justifyContent: "flex-end" }}>
                  {isRemote && (
                    <button
                      onClick={(e) => handleDeleteTrack(e, t)}
                      disabled={deletingId === t.id}
                      title="Excluir música"
                      style={{
                        background: "transparent",
                        border: "none",
                        color: deletingId === t.id ? "#888" : "#555",
                        cursor: "pointer",
                        padding: 6,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <IcoTrash />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* ─── MODAL: Adicionar música do YouTube ─────────────────────────── */}
      {ytOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.75)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setYtOpen(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 480,
              maxHeight: "82vh",
              background: "#141414",
              border: "1px solid #262626",
              borderRadius: 14,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid #222" }}>
              <span style={{ color: "#fff", fontWeight: 700, fontSize: 15 }}>Adicionar Musica</span>
              <button style={{ ...S.iconBtn, color: "#888" }} onClick={() => setYtOpen(false)}><IcoClose /></button>
            </div>

            <form onSubmit={handleYtSearch} style={{ display: "flex", gap: 8, padding: 14, borderBottom: "1px solid #222" }}>
              <input
                style={{
                  flex: 1,
                  background: "#1f1f1f",
                  border: "1px solid #303030",
                  borderRadius: 8,
                  padding: "10px 12px",
                  color: "#fff",
                  fontSize: 14,
                  outline: "none",
                }}
                placeholder="Nome da música ou artista..."
                value={ytQuery}
                onChange={e => setYtQuery(e.target.value)}
                autoFocus
              />
              <button
                type="submit"
                disabled={ytSearching}
                style={{
                  background: accentColor,
                  border: "none",
                  borderRadius: 8,
                  padding: "0 16px",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: ytSearching ? "wait" : "pointer",
                  opacity: ytSearching ? 0.7 : 1,
                }}
              >
                {ytSearching ? "..." : "Buscar"}
              </button>
            </form>

            <form
              onSubmit={handleMp3Upload}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                padding: 14,
                borderBottom: "1px solid #222",
                background: "#111",
              }}
            >
              <span style={{ color: "#aaa", fontSize: 12, fontWeight: 600 }}>
                Ou enviar .mp3 direto do celular
              </span>
              <input
                type="file"
                accept=".mp3,audio/mpeg"
                onChange={e => {
                  const f = e.target.files?.[0] ?? null;
                  setUploadFile(f);
                  if (f && !uploadTitle) {
                    setUploadTitle(f.name.replace(/\.mp3$/i, ""));
                  }
                }}
                style={{ color: "#ccc", fontSize: 12 }}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  style={{
                    flex: 1,
                    background: "#1f1f1f",
                    border: "1px solid #303030",
                    borderRadius: 8,
                    padding: "8px 10px",
                    color: "#fff",
                    fontSize: 13,
                    outline: "none",
                  }}
                  placeholder="Título"
                  value={uploadTitle}
                  onChange={e => setUploadTitle(e.target.value)}
                />
                <input
                  style={{
                    flex: 1,
                    background: "#1f1f1f",
                    border: "1px solid #303030",
                    borderRadius: 8,
                    padding: "8px 10px",
                    color: "#fff",
                    fontSize: 13,
                    outline: "none",
                  }}
                  placeholder="Artista"
                  value={uploadArtist}
                  onChange={e => setUploadArtist(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={uploading || !uploadFile}
                style={{
                  background: uploading || !uploadFile ? "#2a2a2a" : accentColor,
                  border: "none",
                  borderRadius: 8,
                  padding: "9px 14px",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: uploading || !uploadFile ? "not-allowed" : "pointer",
                }}
              >
                {uploading ? "Enviando..." : "Enviar MP3"}
              </button>
            </form>

            <div style={{ flex: 1, overflowY: "auto", padding: 10 }}>
              {ytError && (
                <div style={{ color: "#f87171", fontSize: 13, textAlign: "center", padding: 12 }}>
                  {ytError}
                </div>
              )}

              {ytSearching && (
                <div style={{ color: "#888", fontSize: 13, textAlign: "center", padding: 20 }}>
                  Buscando no YouTube...
                </div>
              )}

              {!ytSearching && ytResults.map(item => {
                const isBusy = ytDownloadingId === item.id;
                return (
                  <div
                    key={item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: 8,
                      borderRadius: 8,
                      marginBottom: 6,
                      background: "#1a1a1a",
                    }}
                  >
                    <img
                      src={item.thumbnail || resolveCoverSrc("/capas/capa_padrao.jpg")}
                      alt=""
                      style={{ width: 48, height: 48, borderRadius: 6, objectFit: "cover", flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ color: "#fff", fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.title}
                      </div>
                      <div style={{ color: "#888", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {item.artist || item.uploader || "YouTube"} {item.duration ? `• ${formatYtDuration(item.duration)}` : ""}
                      </div>
                    </div>
                    <button
                      onClick={() => handleYtDownload(item)}
                      disabled={ytDownloadingId !== null}
                      style={{
                        background: isBusy ? "#333" : accentColor,
                        border: "none",
                        borderRadius: 8,
                        padding: "8px 12px",
                        color: "#fff",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: ytDownloadingId !== null ? "wait" : "pointer",
                        flexShrink: 0,
                      }}
                    >
                      {isBusy ? "Baixando..." : "Baixar"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ─── PLAYER BAR ──────────────────────────────────────────────────── */}
      {currentTrack && (
        <div style={S.bar}>
          {/* now playing */}
          <div style={S.np}>
            <div style={{ ...S.npImg, border: `1.5px solid ${accentColor}44` }}>
              <img
                key={currentTrack.id}
                src={resolveCoverSrc(currentTrack.cover)}
                style={{ width: "100%", height: "100%", objectFit: "cover" as const, borderRadius: 7 }}
                alt=""
                onError={e => { (e.target as HTMLImageElement).src = resolveCoverSrc("/capas/capa_padrao.jpg"); }}
              />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ color: "#f0f0f0", fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{currentTrack.title}</div>
              <div style={{ color: "#777", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>{currentTrack.artist}</div>
            </div>
          </div>

          {/* center controls */}
          <div style={S.center}>
            <div style={S.ctrls}>
              <button className="hide-sm" style={{ ...S.ctrlBtn, color: shuffle ? accentColor : "#444" }} onClick={toggleShuffle}><IcoShuffle /></button>
              <button style={S.ctrlBtn} onClick={playPrev}><IcoPrev /></button>
              <button style={{ ...S.playBtn, background: accentColor }} onClick={() => setPlaying(p => !p)}>
                {playing ? <IcoPause /> : <IcoPlay />}
              </button>
              <button style={S.ctrlBtn} onClick={playNext}><IcoNext /></button>
              <button className="hide-sm" style={{ ...S.ctrlBtn, color: repeat ? accentColor : "#444" }} onClick={() => setRepeat(r => !r)}><IcoRepeat /></button>
            </div>
            <div style={S.prog}>
              <span style={S.time}>{audioRef.current ? fmtSec(audioRef.current.currentTime) : "0:00"}</span>
              <div style={S.progBg} onClick={seek}>
                <div style={{ ...S.progFill, width: `${progress * 100}%`, background: accentColor }} />
                <div style={{ ...S.progThumb, left: `calc(${progress * 100}% - 5px)`, background: accentColor }} />
              </div>
              <span style={S.time}>{currentTrack.duration}</span>
            </div>
          </div>

          {/* volume */}
          <div style={S.vol} className="hide-sm">
            <span style={{ color: "#444", display: "flex" }}><IcoVol /></span>
            <div style={S.volTrack}>
              <div style={{ ...S.volFill, width: `${volume * 100}%`, background: accentColor }} />
              <input type="range" min={0} max={1} step={0.01} value={volume} onChange={e => setVolume(parseFloat(e.target.value))} style={S.volInput} />
            </div>
          </div>
        </div>
      )}

      <style>{`
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:#222;border-radius:3px}
        input[type=range]{-webkit-appearance:none;background:transparent;outline:none;cursor:pointer}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:11px;height:11px;border-radius:50%;background:#fff;margin-top:-4px}
        input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:2px;background:transparent}
        .hide-sm,.hide-md{display:flex!important}
        @media(max-width:900px){.hide-md{display:none!important}}
        @media(max-width:640px){.hide-sm{display:none!important}}
      `}</style>
    </div>
  );
}