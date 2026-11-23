import { useState } from 'react';

interface SlideImageProps {
  url?: string;
  alt: string;
}

const placeholderClass =
  'flex h-full w-full items-center justify-center rounded-[1cqw] border-2 border-dashed border-slate-300 p-[1cqw] text-center text-[2cqw] text-slate-400';

export function SlideImage({ url, alt }: SlideImageProps) {
  // Guardamos la URL que falló: al cambiar la URL se vuelve a intentar sola.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!url) return <div className={placeholderClass}>Sin imagen</div>;
  if (failedUrl === url) return <div className={placeholderClass}>No se pudo cargar la imagen</div>;

  return (
    <img
      src={url}
      alt={alt}
      // Evita el bloqueo de sitios que rechazan peticiones con Referer desde otro origen
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(url)}
      className="h-full w-full object-contain"
    />
  );
}
