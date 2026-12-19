export const meta = {
  title: 'AvnoraJS — Full-Stack JavaScript Framework',
  description: 'File-based routing, SSR, Server Actions, and SSG from AVNORA.',
};

export async function loader() {
  return { version: '1.0.0', tagline: "Engineering What's Next." };
}

export default function HomePage({ data }) {
  return `
    <h1>AvnoraJS <span class="accent">Full-Stack</span></h1>
    <p>${data.tagline} File-based routing, SSR, Server Actions, and SSG — zero Webpack bloat.</p>
  `;
}
