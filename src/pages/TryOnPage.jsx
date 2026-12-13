import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Camera, CameraOff, Download, Heart, ImagePlus, RefreshCcw, Share2, ShoppingBag, Sparkles, Trash2, Wand2, Info } from "lucide-react";
import API, { fileUrl, apiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useStore } from "@/context/StoreContext";
import BeforeAfterSlider from "@/components/BeforeAfterSlider";
import ProductPicker from "@/components/ProductPicker";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const LOADING_LINES = [
  "Reading your photo…",
  "Detecting your feet…",
  "Studying the shoe's design, colour and sole…",
  "Rendering the pair onto your feet…",
  "Finishing shadows and lighting…",
];

export default function TryOnPage() {
  const { user } = useAuth();
  const { addToCart, toggleWishlist } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [config, setConfig] = useState(null);
  const [tab, setTab] = useState("upload");
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [reusePhotoId, setReusePhotoId] = useState(params.get("photo") || "");
  const [reusePreview, setReusePreview] = useState(null);
  const [product, setProduct] = useState(null);
  const [color, setColor] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState(0);
  const [result, setResult] = useState(null);
  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInput = useRef(null);

  useEffect(() => {
    API.get("/tryon/config").then(({ data }) => setConfig(data)).catch(() => setConfig({ configured: false, message: "Could not reach the AI service." }));
  }, []);

  // preselect product from ?product=
  useEffect(() => {
    const pid = params.get("product");
    if (pid) API.get(`/products/${pid}`).then(({ data }) => { setProduct(data.product); setColor(data.product.colors?.[0]?.name || ""); }).catch(() => {});
  }, [params]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } });
      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      toast.error("Camera access denied or unavailable. Check browser permissions and use upload instead.");
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 960;
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" });
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(blob));
      setReusePhotoId("");
      setReusePreview(null);
      stopCamera();
      toast.success("Photo captured — now pick a shoe below");
    }, "image/jpeg", 0.92);
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      toast.error("Photo is larger than 10 MB");
      return;
    }
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
    setReusePhotoId("");
    setReusePreview(null);
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setReusePhotoId("");
    setReusePreview(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const effectivePreview = reusePreview || photoPreview;
  const ready = Boolean((photoFile || reusePhotoId) && product) && !busy;

  const generate = async (overrides = {}) => {
    if (!user) return;
    const p = overrides.product ?? product;
    const c = overrides.color ?? color;
    setBusy(true);
    setLine(0);
    const timer = setInterval(() => setLine((l) => Math.min(l + 1, LOADING_LINES.length - 1)), 4500);
    try {
      const fd = new FormData();
      fd.append("product_id", p.id);
      if (c) fd.append("color", c);
      if (photoFile && !overrides.keepReuse) fd.append("photo", photoFile);
      else if (reusePhotoId || overrides.reuseId) fd.append("photo_file_id", overrides.reuseId || reusePhotoId);
      const { data } = await API.post("/tryon/generate", fd, { timeout: 240000 });
      setResult(data.session);
      if (!overrides.keepReuse) {
        setReusePhotoId(data.session.photo_file_id);
        setReusePreview(null);
        if (photoPreview) URL.revokeObjectURL(photoPreview);
        setPhotoFile(null);
        setPhotoPreview(null);
      }
      toast.success("Try-on ready — saved to your history");
    } catch (e) {
      toast.error(apiError(e, "The AI service could not process this photo. Please try again."));
    } finally {
      clearInterval(timer);
      setBusy(false);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}${result.result_url}`;
    try {
      if (navigator.share) await navigator.share({ title: `Me in ${result.product_name}`, text: "Tried on SoleStudio's virtual mirror", url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Result link copied to clipboard");
      }
    } catch { /* share dismissed */ }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6" data-testid="tryon-signin-required">
        <Wand2 size={40} className="mx-auto text-electric" />
        <h1 className="mt-6 font-display text-4xl font-bold">Virtual Try-On</h1>
        <p className="mt-4 text-muted-foreground">
          Try-on sessions are personal — your photos and AI results are stored privately in your account and you can delete them anytime.
          Log in or create an account to start.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button className="rounded-full bg-ink px-7" data-testid="tryon-login-cta" onClick={() => navigate("/login?from=/virtual-try-on")}>Log in</Button>
          <Button variant="outline" className="rounded-full px-7 border-2 border-ink" data-testid="tryon-signup-cta" onClick={() => navigate("/signup?from=/virtual-try-on")}>Sign up</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow">AI Virtual Try-On · powered by Gemini image models</p>
      <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl" data-testid="tryon-heading">See it on your feet. For real.</h1>

      {config && !config.configured && (
        <Alert className="mt-6 border-amber-300 bg-amber-50" data-testid="tryon-config-warning">
          <Info className="text-amber-600" />
          <AlertTitle>AI credentials missing</AlertTitle>
          <AlertDescription>{config.message}</AlertDescription>
        </Alert>
      )}

      {result ? (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <BeforeAfterSlider before={fileUrl(result.photo_url)} after={fileUrl(result.result_url)} height={480} />
            <p className="mt-2 text-xs text-muted-foreground">Drag the handle to compare your original photo with the AI result.</p>
          </div>
          <div data-testid="tryon-result-panel">
            <p className="eyebrow">Your try-on</p>
            <h2 className="mt-2 font-display text-3xl font-bold">{result.product_name}</h2>
            <p className="mt-1 text-muted-foreground">{result.product_brand} · {result.color}</p>
            <div className="mt-6 grid gap-2.5">
              <Button className="rounded-full bg-ink" data-testid="result-buy-now" onClick={async () => {
                try {
                  const { data: d } = await API.get(`/products/${result.product_id}`);
                  const sizes = d.product.sizes;
                  await addToCart(d.product, sizes[Math.floor(sizes.length / 2)], result.color);
                  navigate("/cart");
                } catch (e) {
                  toast.error(apiError(e, "Could not add to cart"));
                }
              }}>
                <ShoppingBag size={16} className="mr-2" /> Buy now
              </Button>
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="outline" className="rounded-full border-2 border-ink" data-testid="result-change-shoe" onClick={() => setPickerOpen(true)}>
                  <RefreshCcw size={15} className="mr-2" /> Change shoe
                </Button>
                <Button variant="outline" className="rounded-full border-2 border-ink" data-testid="result-change-color" onClick={() => {
                  if (!result) return;
                  API.get(`/products/${result.product_id}`).then(({ data: d }) => {
                    setProduct(d.product); setColor(d.product.colors?.[0]?.name || ""); setResult(null);
                  });
                }}>
                  <Wand2 size={15} className="mr-2" /> Another colour
                </Button>
                <Button variant="outline" className="rounded-full" data-testid="result-download" asChild>
                  <a href={fileUrl(result.result_url)} download={`solestudio-tryon-${result.id}.png`} target="_blank" rel="noreferrer"><Download size={15} className="mr-2" /> Download</a>
                </Button>
                <Button variant="outline" className="rounded-full" data-testid="result-share" onClick={share}><Share2 size={15} className="mr-2" /> Share</Button>
                <Button variant="outline" className="rounded-full" data-testid="result-wishlist" onClick={async () => { await toggleWishlist({ id: result.product_id, name: result.product_name }); }}>
                  <Heart size={15} className="mr-2" /> Wishlist
                </Button>
                <Button variant="ghost" className="rounded-full text-destructive" data-testid="result-remove-photo" onClick={() => setResult(null)}>
                  <Trash2 size={15} className="mr-2" /> Remove
                </Button>
              </div>
            </div>
            <div className="mt-8 rounded-md border bg-card p-4 text-sm text-muted-foreground" data-testid="tryon-privacy-note">
              <p className="font-medium text-foreground">Your photo, your control</p>
              Uploaded and AI-generated images are stored privately, visible only to you, and can be deleted from Try-On History at any time.
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1fr]">
          {/* STEP 1 — PHOTO */}
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-mono text-xs text-white">1</span>
              <h2 className="font-display text-2xl font-bold">Your photo</h2>
            </div>

            <Tabs value={tab} onValueChange={(v) => { setTab(v); stopCamera(); }} className="mt-5">
              <TabsList className="grid w-full grid-cols-2" data-testid="tryon-source-tabs">
                <TabsTrigger value="upload" data-testid="tab-upload"><ImagePlus size={14} className="mr-1.5" /> Upload photo</TabsTrigger>
                <TabsTrigger value="camera" data-testid="tab-camera"><Camera size={14} className="mr-1.5" /> Use camera</TabsTrigger>
              </TabsList>

              <TabsContent value="upload" className="mt-4">
                {effectivePreview ? (
                  <div className="relative overflow-hidden rounded-md" data-testid="photo-preview">
                    <img src={effectivePreview} alt="Your feet" className="aspect-[4/5] w-full object-cover" />
                    <div className="mt-3 flex gap-2">
                      <Button variant="outline" size="sm" className="rounded-full" data-testid="photo-replace" onClick={() => fileInput.current?.click()}>Replace</Button>
                      <Button variant="ghost" size="sm" className="rounded-full text-destructive" data-testid="photo-remove" onClick={clearPhoto}><Trash2 size={14} className="mr-1" /> Remove</Button>
                    </div>
                  </div>
                ) : (
                  <label
                    className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed bg-card text-center transition hover:border-electric"
                    data-testid="upload-dropzone"
                  >
                    <ImagePlus size={32} className="text-muted-foreground" />
                    <p className="font-medium">Click to upload a photo of your feet</p>
                    <p className="max-w-xs text-xs text-muted-foreground">Best results: well-lit, top-down or slightly angled, feet clearly visible. JPG / PNG / WEBP up to 10 MB.</p>
                    <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} data-testid="upload-input" />
                  </label>
                )}
              </TabsContent>

              <TabsContent value="camera" className="mt-4">
                <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-ink" data-testid="camera-panel">
                  {cameraOn ? (
                    <>
                      <video ref={videoRef} playsInline muted className="h-full w-full object-cover" data-testid="camera-video" />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-gradient-to-t from-black/70 to-transparent p-4">
                        <Button className="rounded-full bg-electric px-8" data-testid="camera-capture" onClick={capture}>Capture</Button>
                        <Button variant="outline" size="icon" className="rounded-full border-white/40 text-white hover:bg-white/10" data-testid="camera-stop" onClick={stopCamera} aria-label="Stop camera">
                          <CameraOff size={16} />
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
                      <Camera size={32} className="text-white/60" />
                      <p className="max-w-xs text-sm text-white/70">Use your device camera to capture a photo of your feet. The photo is processed by the same AI pipeline as uploads.</p>
                      <Button className="rounded-full bg-electric px-7" data-testid="camera-start" onClick={startCamera}>Start camera</Button>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            <div className="mt-4 flex items-start gap-2 rounded-md border bg-card p-3 text-xs leading-relaxed text-muted-foreground" data-testid="tryon-mode-note">
              <Info size={14} className="mt-0.5 shrink-0 text-electric" />
              <p>
                <span className="font-medium text-foreground">How processing works:</span> both upload and camera modes run <span className="font-medium text-foreground">photo-based AI generation</span> — the captured frame is sent to the AI model, which returns a new image.
                SoleStudio does <span className="font-medium text-foreground">not</span> offer a real-time AR overlay; there is no live shoe preview on the camera feed, because we never fake results.
              </p>
            </div>
          </div>

          {/* STEP 2 — SHOE */}
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink font-mono text-xs text-white">2</span>
              <h2 className="font-display text-2xl font-bold">Pick a shoe</h2>
            </div>

            {product ? (
              <div className="mt-5 rounded-md border bg-card p-4" data-testid="tryon-selected-shoe">
                <div className="flex gap-4">
                  <img src={fileUrl(product.images[0])} alt={product.name} className="h-24 w-24 rounded-sm object-cover" />
                  <div>
                    <p className="eyebrow">{product.brand}</p>
                    <p className="font-display text-lg font-bold">{product.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{product.gender}'s {product.category}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <p className="eyebrow">Colour — <span className="text-foreground">{color}</span></p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {product.colors.map((c) => (
                      <button key={c.name} title={c.name} data-testid={`tryon-color-${c.name.toLowerCase().replace(/\s+/g, "-")}`} onClick={() => setColor(c.name)}
                        className={`h-8 w-8 rounded-full border-2 transition ${color === c.name ? "border-electric scale-110" : "border-border"}`}
                        style={{ background: c.hex }} aria-label={c.name} />
                    ))}
                  </div>
                </div>
                <Button variant="ghost" size="sm" className="mt-3" data-testid="tryon-change-shoe-btn" onClick={() => setPickerOpen(true)}>Change shoe</Button>
              </div>
            ) : (
              <button className="mt-5 flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed transition hover:border-electric" data-testid="tryon-open-picker" onClick={() => setPickerOpen(true)}>
                <Sparkles size={26} className="text-electric" />
                <span className="font-medium">Browse the collection</span>
                <span className="max-w-xs text-center text-xs text-muted-foreground">Sneakers, sports, casual, formal, heels, boots and sandals — every style is tryable.</span>
              </button>
            )}

            <Button
              size="lg"
              className="mt-6 w-full rounded-full bg-electric py-6 font-mono text-sm uppercase tracking-[0.2em] hover:bg-blue-700"
              data-testid="tryon-generate"
              disabled={!ready || (config && !config.configured)}
              onClick={() => generate()}
            >
              {busy ? "Generating…" : "Try on now"}
            </Button>
            {busy && (
              <div className="mt-4 space-y-2" data-testid="tryon-loading">
                <p className="animate-pulse text-center text-sm text-muted-foreground">{LOADING_LINES[line]}</p>
                <div className="h-1 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full w-1/3 animate-[shimmer_1.4s_linear_infinite] rounded-full bg-electric" />
                </div>
                <p className="text-center text-xs text-muted-foreground">Real AI generation takes 15–60 seconds. Your photo is never shared.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <ProductPicker open={pickerOpen} onOpenChange={setPickerOpen} onSelect={(p) => { setProduct(p); setColor(p.colors?.[0]?.name || ""); }} />
    </div>
  );
}
