export default function Layout({ children }) {
  return `
    <style>
      body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #0B0D0E; color: #F3F5F6; }
      header { padding: 1rem 2rem; border-bottom: 1px solid #2B2E31; display: flex; justify-content: space-between; align-items: center; }
      header a { color: #F3F5F6; text-decoration: none; margin-left: 1.25rem; }
      #avnora-root { max-width: 900px; margin: 3rem auto; padding: 0 1.5rem; }
      .accent { color: #EAB308; }
    </style>
    <header>
      <strong>AvnoraJS</strong>
      <nav>
        <a href="/" data-avnora-link>Home</a>
        <a href="/users/1" data-avnora-link>User #1</a>
        <a href="/health">Health</a>
      </nav>
    </header>
    <main id="avnora-root">${children}</main>
  `;
}
