// Crea un fichero en memoria y lo descarga.
// JS no puede escribir en disco, así que usamos un enlace invisible
// con el atributo `download`, como si el usuario hiciera clic.
export const downloadFile = async (
  data: BlobPart,
  fileName: string,
  type: string,
) => {
  // Blob = los datos del fichero en memoria, con su tipo MIME
  const blob = new Blob([await data], { type });

  // URL temporal (blob:...) que apunta a esos datos
  const url = URL.createObjectURL(blob);

  // Enlace invisible: `download` hace que se descargue en vez de abrirse
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = "none";

  document.body.appendChild(anchor);
  // hacemos que se de click a si mismo
  anchor.click();
  // luego quitamos en anchor
  anchor.remove();

  // Liberamos la memoria un poco después, para no cortar descargas grandes
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Lee el contenido de un archivo como texto (JSON, CSV, TXT...)
export const readFileText = async (file: File): Promise<string> => {
  return await file.text();
};

// Lee un JSON y lo devuelve ya convertido en objeto
export const readFileJSON = async <T = unknown>(file: File): Promise<T> => {
  const text = await file.text();
  return JSON.parse(text) as T; // lanza error si no es un JSON válido
};
