export const featuredProjects = [
  [
    "WhatsApp Image 2026-11-25 at 19.23.03 (5).jpeg",
    "Cam kenarında katı yakıtlı soba"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.00 (2).jpeg",
    "Duvar tipi kombi ve bağlantıları"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.06 (3).jpeg",
    "Bina dışında tesisat uygulaması"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.00 (6).jpeg",
    "Mutfak tezgâhı altı tesisat"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.01 (4).jpeg",
    "Teknik odada kazan ve tesisat"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.04 (1).jpeg",
    "Bacalı soba kurulumu"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.05 (5).jpeg",
    "Mavi su tankı ve bağlantıları"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.22.57 (2).jpeg",
    "İç mekânda soba ve baca bağlantısı"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.03 (1).jpeg",
    "Daire içinde tesisat çalışması"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.00 (3).jpeg",
    "Teknik alanda bacalı ısıtma düzeneği"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.23.01 (2).jpeg",
    "Teknik odada su tankları"
  ],
  [
    "WhatsApp Image 2026-11-25 at 19.22.58 (1).jpeg",
    "Camla çevrili alanda ısıtma sobası"
  ]
];

export function projectImage(file) {
  return `/galeri/${encodeURIComponent(file)}`;
}

export const processProjectPhotos = [2, 1, 4, 0, 3].map((index) => {
  const [file, alt] = featuredProjects[index];
  return { src: projectImage(file), alt };
});
