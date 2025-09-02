import { useState, useRef, useEffect } from "react";

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [gallery, setGallery] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState("camera");
  const [countdown, setCountdown] = useState(0);
  const [layout, setLayout] = useState("single");
  const [frameShots, setFrameShots] = useState<string[]>([]);
  const [effect, setEffect] = useState("none");
  const [frameColor, setFrameColor] = useState("#000000");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);

  async function startCamera() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }

    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(s);
      if (videoRef.current) videoRef.current.srcObject = s;
      setIsCameraOn(true);
    } catch (err) {
      console.error("Camera error:", err);
    }
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      setStream(null);
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsCameraOn(false);
  }

  useEffect(() => {
    if (activeTab === "camera") startCamera();
    else stopCamera();
  }, [activeTab]);

  async function captureSingleFinal() {
    const video = videoRef.current;
    const canvas = hiddenCanvasRef.current;
    if (!video || !canvas) return "";

    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.filter =
      effect === "grayscale"
        ? "grayscale(1)"
        : effect === "sepia"
        ? "sepia(1)"
        : effect === "invert"
        ? "invert(1)"
        : effect === "vintage"
        ? "sepia(0.4) contrast(1.2)"
        : "none";

    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL("image/png");
  }

  async function combineShots(shots: string[]) {
    const count = shots.length;
    const baseW = 1200,
      baseH = 900;
    const padding = 40;
    const w = baseW + padding * 2;
    const h = baseH * count + 100 + padding * (count + 1);

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return "";

    // Bingkai
    ctx.fillStyle = frameColor;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < count; i++) {
      const img = new window.Image();
      img.src = shots[i];
      await new Promise((r) => (img.onload = r));
      ctx.drawImage(img, padding, i * baseH + padding * (i + 1), baseW, baseH);
    }

    // Ambil frame terakhir untuk menghitung brightness
    const lastImgData = ctx.getImageData(
      padding,
      (count - 1) * baseH + padding * count,
      baseW,
      baseH
    );
    let total = 0;
    for (let i = 0; i < lastImgData.data.length; i += 4) {
      total +=
        0.299 * lastImgData.data[i] +
        0.587 * lastImgData.data[i + 1] +
        0.114 * lastImgData.data[i + 2];
    }
    const avgBrightness = total / (lastImgData.data.length / 4);

    // Watermark otomatis kontras
    ctx.fillStyle = avgBrightness > 127 ? "black" : "white";
    ctx.font = "bold 60px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Wijaya's Studio", w / 2, h - 40);

    return c.toDataURL("image/png");
  }

  async function captureHandler() {
    for (let i = 3; i >= 1; i--) {
      setCountdown(i);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(0);

    const url = await captureSingleFinal();
    if (!url) return;

    setFrameShots((prev) => {
      const updated = [...prev, url];
      const needed =
       layout === "double" ? 2 :
       layout === "triple" ? 3 :
       layout === "quad" ? 4 : 
       1;

      if (updated.length >= needed) {
        combineShots(updated).then((finalUrl) => {
          setGallery((g) => [finalUrl, ...g]);
          setActiveTab("gallery");
        });
        return [];
      }
      return updated;
    });
  }

  function downloadImage(src: string, index: number) {
    const link = document.createElement("a");
    link.href = src;
    link.download = `epixelab_photo_${index + 1}.png`;
    link.click();
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center p-4">
      <h1 className="text-2xl font-bold mb-4">📸 Wijaya's Studio</h1>

      <div className="flex gap-2 mb-4">
        <button
          className={`px-3 py-1 rounded ${
            activeTab === "camera" ? "bg-blue-500 text-white" : "bg-gray-200"
          }`}
          onClick={() => setActiveTab("camera")}
        >
          Camera
        </button>
        <button
          className={`px-3 py-1 rounded ${
            activeTab === "gallery" ? "bg-blue-500 text-white" : "bg-gray-200"
          }`}
          onClick={() => setActiveTab("gallery")}
        >
          Gallery ({gallery.length})
        </button>
      </div>

      {activeTab === "camera" && isCameraOn && (
        <div className="flex flex-col items-center gap-4 w-full">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-80 rounded shadow"
            style={{
              filter:
                effect === "grayscale"
                  ? "grayscale(1)"
                  : effect === "sepia"
                  ? "sepia(1)"
                  : effect === "invert"
                  ? "invert(1)"
                  : effect === "vintage"
                  ? "sepia(0.4) contrast(1.2)"
                  : "none",
            }}
          ></video>

          <div className="flex flex-row items-center gap-6 flex-wrap mt-2 w-full justify-center">
            <div className="flex flex-col items-start">
              <label className="font-semibold">Layout</label>
              <select
                value={layout}
                onChange={(e) => setLayout(e.target.value)}
                className="border p-2 rounded"
              >
                <option value="single">Single</option>
                <option value="double">Strip 2x</option>
                <option value="triple">Strip 3x</option>
                <option value="quad">Strip 4x</option>
              </select>
            </div>

            <div className="flex flex-col items-start">
              <label className="font-semibold">Effect</label>
              <select
                value={effect}
                onChange={(e) => setEffect(e.target.value)}
                className="border p-2 rounded"
              >
                <option value="none">No Effect</option>
                <option value="grayscale">Grayscale</option>
                <option value="sepia">Sepia</option>
                <option value="invert">Invert</option>
                <option value="vintage">Vintage</option>
              </select>
            </div>

            <div className="flex flex-col items-start">
              <label className="font-semibold">Frame Color</label>
              <input
                type="color"
                value={frameColor}
                onChange={(e) => setFrameColor(e.target.value)}
                className="w-16 h-10 border rounded"
              />
            </div>

            <div className="flex flex-col items-start mt-5">
              <button
                onClick={captureHandler}
                className="px-6 py-2 bg-green-500 text-white rounded-lg shadow"
              >
                Capture
              </button>
            </div>
          </div>

          {countdown > 0 && <p className="text-xl font-bold">{countdown}</p>}

          {frameShots.length > 0 && (
            <div className="flex gap-2 mt-4 flex-wrap justify-center">
              {frameShots.map((s, i) => (
                <img
                  key={i}
                  src={s}
                  alt="frame"
                  className="w-24 h-16 object-cover border"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "gallery" && (
        <div className="grid grid-cols-2 gap-4">
          {gallery.map((g, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <img
                src={g}
                alt={`shot-${i}`}
                className="w-40 border rounded shadow"
              />
              <button
                onClick={() => downloadImage(g, i)}
                className="px-3 py-1 bg-blue-500 text-white rounded text-sm"
              >
                Download
              </button>
            </div>
          ))}
        </div>
      )}

      <canvas ref={hiddenCanvasRef} className="hidden"></canvas>
    </div>
  );
}
