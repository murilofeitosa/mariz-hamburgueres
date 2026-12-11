/* Gera as imagens estáticas em assets/img/  →  node tools/build-images.js
   Os PNG (og-image.png e apple-touch-icon.png) saem de tools/og-image.html
   e do favicon; veja o README para regenerá-los. */
const fs = require("fs");
const path = require("path");
const Art = require("../js/burger-art.js");

const out = path.join(__dirname, "..", "assets", "img");
fs.mkdirSync(out, { recursive: true });
const write = (name, content) => fs.writeFileSync(path.join(out, name), content.trim() + "\n");

// Marca: hambúrguer estilizado em dourado
const markShapes = (stroke) => `
  <path d="M14 30c0-10 8-16 18-16s18 6 18 16z" fill="#f2c14e"/>
  <g fill="#1b1713"><ellipse cx="26" cy="21" rx="1.6" ry="1" transform="rotate(-20 26 21)"/><ellipse cx="33" cy="19" rx="1.6" ry="1"/><ellipse cx="39" cy="22" rx="1.6" ry="1" transform="rotate(20 39 22)"/><ellipse cx="30" cy="25.5" rx="1.6" ry="1"/></g>
  <path d="M13 34.5h38" stroke="#f2c14e" stroke-width="${stroke}" stroke-linecap="round"/>
  <path d="M15 39.5c3 2.6 5 2.6 8 0s5-2.6 8 0 5 2.6 8 0 5-2.6 8 0" fill="none" stroke="#f0703f" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M14 44.5h36v1.5c0 2.5-2 4.5-4.5 4.5h-27c-2.5 0-4.5-2-4.5-4.5z" fill="#f2c14e"/>`;

write("mark.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="1" y="1" width="62" height="62" rx="18" fill="#1b1713" stroke="#f2c14e" stroke-opacity=".45" stroke-width="2"/>
  ${markShapes(3.4)}
</svg>`);

write("favicon.svg", `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="16" fill="#1b1713"/>
  ${markShapes(4)}
</svg>`);

// Ilustrações de destaque (para uso em redes sociais, impressos etc.)
const items = {
  "burger-xtudo.svg": [["burger", "presunto", "queijo", "ovo", "bacon", "salada", "tomate"], "X-Tudo"],
  "burger-picanha.svg": [["picanha", "queijo", "salada"], "X-Picanha"],
  "burger-mignon.svg": [["mignon", "vinagrete", "cheddar", "queijo"], "X-Filé Mignon"],
  "burger-classico.svg": [["burger", "queijo"], "X-Burguer"]
};
for (const [file, [ings, label]] of Object.entries(items)) write(file, Art.burger(ings, { label }));

console.log("Imagens geradas em", out);
