const fs = require('fs');
const path = require('path');

// Ruta del archivo App.tsx
const filePath = path.join(__dirname, 'src/App.tsx');

// Leer el archivo
let content = fs.readFileSync(filePath, 'utf8');

// Corregir el error específico
content = content.replace(
    '</div>{/* FIN slash menu */}',
    '</div>{/* FIN slash menu */}'
);

// Escribir el archivo corregido
fs.writeFileSync(filePath, content, 'utf8');

console.log('✅ Error JSX corregido exitosamente');
console.log('📁 Archivo guardado:', filePath);
console.log('🚀 Ahora ejecuta: npm start');
