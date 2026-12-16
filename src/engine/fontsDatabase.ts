export type FontCategory = 'script' | 'imprenta' | 'decorativa';

export interface FontItem {
  name: string;
  family: string;
  category: FontCategory;
  boldRecommended: boolean;
  label: string;
  hasBold: boolean;
}

export const FONTS_DATABASE: FontItem[] = [
  // ==========================================
  // CURSIVAS / SCRIPT (Ideales para cake toppers unidos de 1 sola pieza)
  // ==========================================
  { name: 'Pacifico', family: 'Pacifico', category: 'script', boldRecommended: false, label: 'Cursiva Moderna Gruesa', hasBold: false },
  { name: 'Dancing Script', family: 'Dancing Script', category: 'script', boldRecommended: true, label: 'Cursiva Fluida / Alegre', hasBold: true },
  { name: 'Caveat', family: 'Caveat', category: 'script', boldRecommended: true, label: 'Manuscrita Desenfadada', hasBold: true },
  { name: 'Great Vibes', family: 'Great Vibes', category: 'script', boldRecommended: false, label: 'Cursiva Elegante / Boda', hasBold: false },
  { name: 'Satisfy', family: 'Satisfy', category: 'script', boldRecommended: false, label: 'Cursiva Pincel Suave', hasBold: false },
  { name: 'Lobster', family: 'Lobster', category: 'script', boldRecommended: false, label: 'Cursiva Gruesa / Destacada', hasBold: false },
  { name: 'Lobster Two', family: 'Lobster Two', category: 'script', boldRecommended: true, label: 'Cursiva Estilizada', hasBold: true },
  { name: 'Sacramento', family: 'Sacramento', category: 'script', boldRecommended: true, label: 'Cursiva Delicada / Dulce', hasBold: false },
  { name: 'Yellowtail', family: 'Yellowtail', category: 'script', boldRecommended: false, label: 'Cursiva Retro Pincel', hasBold: false },
  { name: 'Parisienne', family: 'Parisienne', category: 'script', boldRecommended: false, label: 'Cursiva Francesa Clásica', hasBold: false },
  { name: 'Alex Brush', family: 'Alex Brush', category: 'script', boldRecommended: true, label: 'Cursiva Caligráfica Fina', hasBold: false },
  { name: 'Allura', family: 'Allura', category: 'script', boldRecommended: true, label: 'Cursiva Fina & Suave', hasBold: false },
  { name: 'Kaushan Script', family: 'Kaushan Script', category: 'script', boldRecommended: false, label: 'Pincel Rústico / Enérgico', hasBold: false },
  { name: 'Cookie', family: 'Cookie', category: 'script', boldRecommended: false, label: 'Cursiva Años 50 / Dulce', hasBold: false },
  { name: 'Playball', family: 'Playball', category: 'script', boldRecommended: false, label: 'Cursiva Deportiva / 15 Años', hasBold: false },
  { name: 'Marck Script', family: 'Marck Script', category: 'script', boldRecommended: false, label: 'Cursiva Suave de Pluma', hasBold: false },
  { name: 'Courgette', family: 'Courgette', category: 'script', boldRecommended: false, label: 'Cursiva Compacta Muy Legible', hasBold: false },
  { name: 'Damion', family: 'Damion', category: 'script', boldRecommended: false, label: 'Cursiva Redonda Casual', hasBold: false },
  { name: 'Norican', family: 'Norican', category: 'script', boldRecommended: false, label: 'Caligrafía Clásica Gruesa', hasBold: false },
  { name: 'Grand Hotel', family: 'Grand Hotel', category: 'script', boldRecommended: false, label: 'Cursiva Cinta Vertical', hasBold: false },
  { name: 'Leckerli One', family: 'Leckerli One', category: 'script', boldRecommended: false, label: 'Cursiva Gruesa Cartoon', hasBold: false },
  { name: 'Berkshire Swash', family: 'Berkshire Swash', category: 'script', boldRecommended: false, label: 'Majestuosa con Florituras', hasBold: false },
  { name: 'Bad Script', family: 'Bad Script', category: 'script', boldRecommended: false, label: 'Manuscrita Infantil / Libre', hasBold: false },
  { name: 'Italianno', family: 'Italianno', category: 'script', boldRecommended: false, label: 'Caligrafía Italiana Fina', hasBold: false },
  { name: 'MonteCarlo', family: 'MonteCarlo', category: 'script', boldRecommended: false, label: 'Caligrafía Real / Quinceañera', hasBold: false },
  { name: 'Arizonia', family: 'Arizonia', category: 'script', boldRecommended: false, label: 'Caligrafía Fluida con Lazos', hasBold: false },
  { name: 'Qwigley', family: 'Qwigley', category: 'script', boldRecommended: false, label: 'Cursiva Festiva con Lazos', hasBold: false },
  { name: 'Engagement', family: 'Engagement', category: 'script', boldRecommended: false, label: 'Cursiva Compromiso / Aniversario', hasBold: false },
  { name: 'Sail', family: 'Sail', category: 'script', boldRecommended: false, label: 'Cursiva Náutica Gruesa', hasBold: false },
  { name: 'Clicker Script', family: 'Clicker Script', category: 'script', boldRecommended: false, label: 'Cursiva Liviana & Dinámica', hasBold: false },
  { name: 'Rochester', family: 'Rochester', category: 'script', boldRecommended: false, label: 'Cursiva Victoriana Formal', hasBold: false },
  { name: 'Aguafina Script', family: 'Aguafina Script', category: 'script', boldRecommended: false, label: 'Caligrafía Semiformal Fina', hasBold: false },
  { name: 'Ruthie', family: 'Ruthie', category: 'script', boldRecommended: false, label: 'Cursiva Romántica Inclinada', hasBold: false },
  { name: 'Bilbo Swash Caps', family: 'Bilbo Swash Caps', category: 'script', boldRecommended: false, label: 'Cursiva con Remates Curvos', hasBold: false },
  { name: 'Kalam', family: 'Kalam', category: 'script', boldRecommended: true, label: 'Marcador Grueso Artesanal', hasBold: true },
  { name: 'Shadows Into Light', family: 'Shadows Into Light', category: 'script', boldRecommended: false, label: 'Manuscrita Juvenil Fina', hasBold: false },
  { name: 'Indie Flower', family: 'Indie Flower', category: 'script', boldRecommended: false, label: 'Manuscrita Dulce / Tierna', hasBold: false },
  { name: 'Gloria Hallelujah', family: 'Gloria Hallelujah', category: 'script', boldRecommended: false, label: 'Tiza / Pizarra Escolar', hasBold: false },
  { name: 'Covered By Your Grace', family: 'Covered By Your Grace', category: 'script', boldRecommended: false, label: 'Marcador Rápido Casual', hasBold: false },
  { name: 'Just Another Hand', family: 'Just Another Hand', category: 'script', boldRecommended: false, label: 'Manuscrita Alta y Estrecha', hasBold: false },
  { name: 'Amatic SC', family: 'Amatic SC', category: 'script', boldRecommended: true, label: 'Manuscrita Alta / Rústica', hasBold: true },
  { name: 'Reenie Beanie', family: 'Reenie Beanie', category: 'script', boldRecommended: false, label: 'Pluma Espontánea Divertida', hasBold: false },
  { name: 'Tangerine', family: 'Tangerine', category: 'script', boldRecommended: true, label: 'Caligrafía Alta Tradicional', hasBold: true },
  { name: 'Pinyon Script', family: 'Pinyon Script', category: 'script', boldRecommended: false, label: 'Cursiva Aristocrática / Lujo', hasBold: false },
  { name: 'Rouge Script', family: 'Rouge Script', category: 'script', boldRecommended: false, label: 'Cursiva Romántica de Cartel', hasBold: false },

  // ==========================================
  // IMPRENTA / SANS-SERIF & SERIF (Letras firmes, claras y modernas)
  // ==========================================
  { name: 'Montserrat', family: 'Montserrat', category: 'imprenta', boldRecommended: true, label: 'Imprenta Moderna Geométrica', hasBold: true },
  { name: 'Playfair Display', family: 'Playfair Display', category: 'imprenta', boldRecommended: true, label: 'Serif Elegante / Editorial', hasBold: true },
  { name: 'Oswald', family: 'Oswald', category: 'imprenta', boldRecommended: false, label: 'Imprenta Alta / Condensada', hasBold: true },
  { name: 'Cinzel', family: 'Cinzel', category: 'imprenta', boldRecommended: true, label: 'Mayúsculas Romanas / Premium', hasBold: true },
  { name: 'Cinzel Decorative', family: 'Cinzel Decorative', category: 'imprenta', boldRecommended: true, label: 'Mayúsculas con Florituras', hasBold: true },
  { name: 'Bebas Neue', family: 'Bebas Neue', category: 'imprenta', boldRecommended: false, label: 'Imprenta Bloque / Mayúsculas', hasBold: false },
  { name: 'Quicksand', family: 'Quicksand', category: 'imprenta', boldRecommended: true, label: 'Redondeada & Dulce', hasBold: true },
  { name: 'Poppins', family: 'Poppins', category: 'imprenta', boldRecommended: true, label: 'Minimalista & Limpia', hasBold: true },
  { name: 'Lora', family: 'Lora', category: 'imprenta', boldRecommended: true, label: 'Serif Clásica Equilibrada', hasBold: true },
  { name: 'Abril Fatface', family: 'Abril Fatface', category: 'imprenta', boldRecommended: false, label: 'Imprenta Gruesa Vintage', hasBold: false },
  { name: 'Anton', family: 'Anton', category: 'imprenta', boldRecommended: false, label: 'Extra Gruesa Impacto', hasBold: false },
  { name: 'League Spartan', family: 'League Spartan', category: 'imprenta', boldRecommended: true, label: 'Imprenta Geométrica Fuerte', hasBold: true },
  { name: 'Barlow', family: 'Barlow', category: 'imprenta', boldRecommended: true, label: 'Neogrotesca Limpia', hasBold: true },
  { name: 'Barlow Condensed', family: 'Barlow Condensed', category: 'imprenta', boldRecommended: true, label: 'Condensada Ahorro de Espacio', hasBold: true },
  { name: 'Roboto', family: 'Roboto', category: 'imprenta', boldRecommended: true, label: 'Moderna Universal', hasBold: true },
  { name: 'Roboto Slab', family: 'Roboto Slab', category: 'imprenta', boldRecommended: true, label: 'Imprenta con Serifs Rectos', hasBold: true },
  { name: 'Inter', family: 'Inter', category: 'imprenta', boldRecommended: true, label: 'Minimalista & Precisa', hasBold: true },
  { name: 'Merriweather', family: 'Merriweather', category: 'imprenta', boldRecommended: true, label: 'Serif Cálida Tradicional', hasBold: true },
  { name: 'Bodoni Moda', family: 'Bodoni Moda', category: 'imprenta', boldRecommended: true, label: 'Alta Costura / Glamour', hasBold: true },
  { name: 'Cormorant Garamond', family: 'Cormorant Garamond', category: 'imprenta', boldRecommended: true, label: 'Serif Artística / Bautismo', hasBold: true },
  { name: 'DM Sans', family: 'DM Sans', category: 'imprenta', boldRecommended: true, label: 'Sans Geométrica Actual', hasBold: true },
  { name: 'Rubik', family: 'Rubik', category: 'imprenta', boldRecommended: true, label: 'Bordes Suaves (Ideal 3D)', hasBold: true },
  { name: 'Fjalla One', family: 'Fjalla One', category: 'imprenta', boldRecommended: false, label: 'Condensada de Titulares', hasBold: false },
  { name: 'Teko', family: 'Teko', category: 'imprenta', boldRecommended: true, label: 'Imprenta Ultra Alta', hasBold: true },
  { name: 'Prata', family: 'Prata', category: 'imprenta', boldRecommended: false, label: 'Didone Femenina Sofisticada', hasBold: false },
  { name: 'Marcellus', family: 'Marcellus', category: 'imprenta', boldRecommended: false, label: 'Mayúsculas Esculpidas', hasBold: false },
  { name: 'Yeseva One', family: 'Yeseva One', category: 'imprenta', boldRecommended: false, label: 'Serif Curvilínea Gruesa', hasBold: false },
  { name: 'Ultra', family: 'Ultra', category: 'imprenta', boldRecommended: false, label: 'Extra Gruesa Titán (Ultra 3D)', hasBold: false },
  { name: 'Alfa Slab One', family: 'Alfa Slab One', category: 'imprenta', boldRecommended: false, label: 'Bloque Grueso con Serif', hasBold: false },
  { name: 'Archivo Black', family: 'Archivo Black', category: 'imprenta', boldRecommended: false, label: 'Bloque Negro Macizo', hasBold: false },

  // ==========================================
  // DECORATIVAS / TEMÁTICAS / INFANTILES (Cumpleaños, Gamer, Retro, Fiesta)
  // ==========================================
  { name: 'Fredoka', family: 'Fredoka', category: 'decorativa', boldRecommended: false, label: 'Infantil Redonda / Pop', hasBold: true },
  { name: 'Comfortaa', family: 'Comfortaa', category: 'decorativa', boldRecommended: true, label: 'Futurista Redondeada', hasBold: true },
  { name: 'Righteous', family: 'Righteous', category: 'decorativa', boldRecommended: false, label: 'Retro Wave & Moderna', hasBold: false },
  { name: 'Shrikhand', family: 'Shrikhand', category: 'decorativa', boldRecommended: false, label: 'Retro Gruesa / Fiesta 70s', hasBold: false },
  { name: 'Chewy', family: 'Chewy', category: 'decorativa', boldRecommended: false, label: 'Divertida / Cumple Infantil', hasBold: false },
  { name: 'Bangers', family: 'Bangers', category: 'decorativa', boldRecommended: false, label: 'Estilo Cómic / Superhéroes', hasBold: false },
  { name: 'Luckiest Guy', family: 'Luckiest Guy', category: 'decorativa', boldRecommended: false, label: 'Letras Globo / Circo', hasBold: false },
  { name: 'Boogaloo', family: 'Boogaloo', category: 'decorativa', boldRecommended: false, label: 'Retro Años 60 Groovy', hasBold: false },
  { name: 'Carter One', family: 'Carter One', category: 'decorativa', boldRecommended: false, label: 'Bloque Redondeado Titular', hasBold: false },
  { name: 'Creepster', family: 'Creepster', category: 'decorativa', boldRecommended: false, label: 'Terror / Halloween / Monstruos', hasBold: false },
  { name: 'Bungee', family: 'Bungee', category: 'decorativa', boldRecommended: false, label: 'Carteles Urbanos / Letra Bloque', hasBold: false },
  { name: 'Chango', family: 'Chango', category: 'decorativa', boldRecommended: false, label: 'Gigante Mexicana / Fiesta', hasBold: false },
  { name: 'Henny Penny', family: 'Henny Penny', category: 'decorativa', boldRecommended: false, label: 'Cuento de Hadas / Fantasía', hasBold: false },
  { name: 'Sniglet', family: 'Sniglet', category: 'decorativa', boldRecommended: true, label: 'Infantil Curva Muy Amigable', hasBold: true },
  { name: 'Slackey', family: 'Slackey', category: 'decorativa', boldRecommended: false, label: 'Desenfadada & Divertida', hasBold: false },
  { name: 'Modak', family: 'Modak', category: 'decorativa', boldRecommended: false, label: 'Extra Inflada Burbuja (Unida 3D)', hasBold: false },
  { name: 'Press Start 2P', family: 'Press Start 2P', category: 'decorativa', boldRecommended: false, label: 'Pixel Art / Gamer / Minecraft', hasBold: false },
  { name: 'Black Ops One', family: 'Black Ops One', category: 'decorativa', boldRecommended: false, label: 'Militar / Stencil / Acción', hasBold: false },
  { name: 'Monoton', family: 'Monoton', category: 'decorativa', boldRecommended: false, label: 'Líneas Paralelas Retro Disco', hasBold: false },
  { name: 'Rye', family: 'Rye', category: 'decorativa', boldRecommended: false, label: 'Lejano Oeste / Vaqueros', hasBold: false },
  { name: 'Mystery Quest', family: 'Mystery Quest', category: 'decorativa', boldRecommended: false, label: 'Magia / Hechizos / Brujitas', hasBold: false },
  { name: 'Spicy Rice', family: 'Spicy Rice', category: 'decorativa', boldRecommended: false, label: 'Tropical / Carnaval / Verano', hasBold: false },
  { name: 'DynaPuff', family: 'DynaPuff', category: 'decorativa', boldRecommended: true, label: 'Burbuja Puffy Moderna', hasBold: true },
  { name: 'Caprasimo', family: 'Caprasimo', category: 'decorativa', boldRecommended: false, label: 'Retro 70s Gruesa Pastelera', hasBold: false },
];

const LOCAL_FONT_URLS: Record<string, string> = {
  Pacifico: '/fonts/Pacifico-Regular.ttf',
  Fredoka: '/fonts/Fredoka-Bold.ttf',
  'Playfair Display': '/fonts/PlayfairDisplay-Bold.ttf',
  Montserrat: '/fonts/Montserrat-Bold.ttf',
};

export function toFontSlug(family: string): string {
  return family.trim().toLowerCase().replace(/\s+/g, '-');
}

/**
 * Returns candidate URLs to load a font for opentype.js (local first if bundled, then Fontsource WOFF).
 */
export function getFontCandidateUrls(item: FontItem): string[] {
  const urls: string[] = [];
  if (LOCAL_FONT_URLS[item.name]) {
    urls.push(LOCAL_FONT_URLS[item.name]);
  }
  const slug = toFontSlug(item.family);
  if (item.hasBold) {
    urls.push(`https://cdn.jsdelivr.net/fontsource/fonts/${slug}@latest/latin-700-normal.woff`);
  }
  urls.push(`https://cdn.jsdelivr.net/fontsource/fonts/${slug}@latest/latin-400-normal.woff`);
  return urls;
}

