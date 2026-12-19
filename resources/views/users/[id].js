export const meta = ({ params }) => ({
  title: `User #${params[0]} — AvnoraJS`,
});

export default function UserPage({ params }) {
  return `
    <h1>User Profile <span class="accent">#${params[0]}</span></h1>
    <p>Rendered via file-based dynamic view <code>resources/views/users/[id].js</code>.</p>
  `;
}
