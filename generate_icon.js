const fs = require('fs');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>`;

// We'll just base64 encode the SVG for use in an img tag, 
// which is somewhat supported, or we can use it directly.
const b64 = Buffer.from(svg).toString('base64');
console.log('data:image/svg+xml;base64,' + b64);
