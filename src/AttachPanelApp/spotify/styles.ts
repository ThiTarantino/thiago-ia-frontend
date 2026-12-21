import type React from "react";

export const S: Record<string, React.CSSProperties> = {
  root:    { position:"fixed", inset:0, display:"flex", flexDirection:"column", background:"#0a0a0a", color:"#fff", fontFamily:"'Helvetica Neue',Arial,sans-serif", zIndex:9999, overflow:"hidden" },
  overlay: { position:"fixed", inset:0, background:"rgba(0,0,0,0.72)", zIndex:10500, backdropFilter:"blur(6px)" },

  // sidebar
  sidebar:        { position:"fixed", left:0, top:0, bottom:90, width:270, background:"#0c0c0c", borderRight:"1px solid #181818", display:"flex", flexDirection:"column", zIndex:11000, transition:"transform 0.26s cubic-bezier(.4,0,.2,1)", overflow:"hidden" },
  sideTop:        { display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 14px 14px", borderBottom:"1px solid #181818", flexShrink:0 },
  sideLogo:       { display:"flex", alignItems:"center", gap:10 },
  sideLogoIcon:   { width:32, height:32, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", color:"#000", flexShrink:0 },
  sideLogoText:   { fontWeight:800, fontSize:14, letterSpacing:"-0.3px" },
  sideSearchWrap: { display:"flex", alignItems:"center", gap:8, margin:"10px 12px 6px", background:"#181818", borderRadius:8, padding:"7px 11px", flexShrink:0 },
  sideSearchInput:{ flex:1, background:"none", border:"none", color:"#ccc", fontSize:13, outline:"none" },
  sideLabel:      { padding:"10px 14px 6px", fontSize:9, fontWeight:700, letterSpacing:1.8, color:"#333", textTransform:"uppercase" as const, flexShrink:0 },
  artistRow:      { display:"flex", alignItems:"center", gap:10, padding:"8px 14px", cursor:"pointer", transition:"background 0.12s" },
  artistDot:      { width:7, height:7, borderRadius:"50%", flexShrink:0 },
  artistName:     { flex:1, fontSize:13, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" as const },
  artistBadge:    { fontSize:11, color:"#333", fontWeight:700, minWidth:18, textAlign:"right" as const },
  sairBtn: { background: "none", border: "1px solid #2a2a2a", borderRadius: 14, padding: "5px 12px", color: "#aaa", fontSize: 12, fontWeight: 600, cursor: "pointer", flexShrink: 0 },

  // main
  main:      { flex:1, overflowY:"auto", marginBottom:90, display:"flex", flexDirection:"column" },
  topBar:    { display:"flex", alignItems:"center", gap:10, padding:"12px 18px", position:"sticky", top:0, background:"#0a0a0add", backdropFilter:"blur(20px)", zIndex:10, borderBottom:"1px solid #111", flexShrink:0 },
  menuBtn:   { background:"none", border:"none", cursor:"pointer", color:"#777", padding:"5px", display:"flex", alignItems:"center", borderRadius:6, flexShrink:0 },
  searchBox: { flex:1, display:"flex", alignItems:"center", gap:8, background:"#141414", border:"1px solid #1e1e1e", borderRadius:10, padding:"7px 13px" },
  searchInput:{ flex:1, background:"none", border:"none", color:"#ddd", fontSize:13, outline:"none" },
  iconBtn:   { background:"none", border:"none", cursor:"pointer", color:"#888", padding:4, display:"flex", alignItems:"center", borderRadius:4 },

  // banner — image + text only, NO buttons
  banner:    { display:"flex", alignItems:"center", gap:20, padding:"22px 22px 14px", flexShrink:0 },
  bannerArt: { width:96, height:96, borderRadius:10, background:"#181818", border:"1px solid #1e1e1e", display:"flex", alignItems:"center", justifyContent:"center", color:"#2a2a2a", flexShrink:0 },
  bannerMeta:{ display:"flex", flexDirection:"column", gap:3 },
  bannerTag: { fontSize:10, fontWeight:700, color:"#444", letterSpacing:2, textTransform:"uppercase" as const },
  bannerTitle:{ fontSize:34, fontWeight:900, margin:0, lineHeight:1.1, letterSpacing:"-0.5px", color:"#efefef" },
  bannerCount:{ color:"#555", fontSize:13, display:"flex", alignItems:"center", gap:10 },
  clearBtn:  { color:"#666", fontSize:11, cursor:"pointer", background:"#181818", padding:"2px 8px", borderRadius:4 },

  // action bar — shuffle LEFT, play RIGHT
  actionBar:     { display:"flex", alignItems:"center", padding:"10px 22px 6px", flexShrink:0 },
  actionShuffle: { display:"flex", alignItems:"center", gap:5, background:"transparent", border:"1.5px solid", borderRadius:20, padding:"8px 8px", cursor:"pointer", transition:"all .15s", fontFamily:"inherit" },
  actionPlay:    { width:50, height:50, borderRadius:"50%", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"#000", flexShrink:0, boxShadow:"0 4px 18px rgba(0,0,0,0.5)", transition:"transform .1s" },

  // table
  tableHead: { display:"flex", alignItems:"center", padding:"6px 18px", borderTop:"1px solid #141414", borderBottom:"1px solid #141414", color:"#2e2e2e", fontSize:10, fontWeight:700, letterSpacing:1.5, textTransform:"uppercase" as const, flexShrink:0 },
  list:      { padding:"4px 0 8px" },
  row:       { display:"flex", alignItems:"center", padding:"7px 18px", cursor:"pointer", transition:"background .1s" },
  thumb:     { width:36, height:36, borderRadius:4, flexShrink:0, overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center" },
  empty:     { display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:12, padding:"60px 0", color:"#333" },

  // player bar
  bar:    { position:"fixed", bottom:0, left:0, right:0, height:90, background:"#0c0c0c", borderTop:"1px solid #181818", display:"flex", alignItems:"center", padding:"0 18px", gap:14, zIndex:1000 },
  np:     { display:"flex", alignItems:"center", gap:11, flex:1, minWidth:0 },
  npImg:  { width:50, height:50, borderRadius:8, flexShrink:0, overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center" },
  center: { flex:2, display:"flex", flexDirection:"column", alignItems:"center", gap:5, minWidth:0 },
  ctrls:  { display:"flex", alignItems:"center", gap:18 },
  ctrlBtn:{ background:"none", border:"none", cursor:"pointer", color:"#444", display:"flex", alignItems:"center", padding:0, transition:"color .15s" },
  playBtn:{ width:38, height:38, borderRadius:"50%", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"#000", flexShrink:0 },
  prog:   { display:"flex", alignItems:"center", gap:8, width:"100%" },
  time:   { color:"#3a3a3a", fontSize:10, minWidth:30, textAlign:"center" as const },
  progBg: { flex:1, height:3, background:"#1e1e1e", borderRadius:2, cursor:"pointer", position:"relative" },
  progFill:{ height:"100%", borderRadius:2, transition:"width .2s linear" },
  progThumb:{ position:"absolute", top:-4, width:10, height:10, borderRadius:"50%", pointerEvents:"none" as const },
  vol:    { display:"flex", alignItems:"center", gap:8, flex:1, justifyContent:"flex-end", minWidth:120 },
  volTrack:{ width:90, height:3, background:"#1e1e1e", borderRadius:2, position:"relative" },
  volFill:{ height:"100%", borderRadius:2, position:"absolute", top:0, left:0, pointerEvents:"none" as const },
  volInput:{ position:"absolute", inset:"-7px 0", width:"100%", opacity:0, cursor:"pointer" },
};