// Una foto de lo que se ve ahora mismo en DottoSora, en PNG.
import { callDesktop, isDesktop } from "./desktop";

/** Falla si no se puede, o si la persona no da permiso (NotAllowedError) */
export async function captureScreen(): Promise<Blob> {
  if (!isDesktop) return captureTab();
  const png = await callDesktop<string>("capture_window");
  return (await fetch(`data:image/png;base64,${png}`)).blob();
}

/** En la web hay que compartir la pestaña un momento: el navegador pregunta siempre */
async function captureTab(): Promise<Blob> {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { cursor: "never" },
    audio: false,
    preferCurrentTab: true, // solo Chrome y parecidos; los demás dejan elegir
  } as DisplayMediaStreamOptions);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")!.drawImage(video, 0, 0);
    return await toPng(canvas);
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
