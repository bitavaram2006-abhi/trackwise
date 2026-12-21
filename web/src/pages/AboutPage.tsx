interface TechEntry {
  name: string;
  category: string;
  why: string;
}

interface TeamMember {
  name: string;
  rollNo: string;
  email: string;
  phone: string;    
  phoneLabel: string;  
}

const TECHNOLOGIES: TechEntry[] = [
  {
    name: 'React 19 + TypeScript + Vite',
    category: 'Frontend & Tooling',
    why: 'Provides fast HMR development, modular UI components, and strict compile-time type safety across shipment models and risk calculations.',
  },
  {
    name: 'Tailwind CSS v4',
    category: 'Styling & Theme',
    why: 'Enables rapid, responsive Control Tower layouts, consistent status badges, and seamless Light/Dark mode theming.',
  },
  {
    name: 'React Router DOM',
    category: 'Routing & Access',
    why: 'Cleanly separates authenticated team operations from the public, read-only /track/:trackingId customer view.',
  },
  {
    name: 'Firebase (Auth & Firestore)',
    category: 'Auth & Real-Time DB',
    why: 'Delivers Google Sign-In and real-time onSnapshot synchronization for shipments and milestones without maintaining a custom backend server.',
  },
  {
    name: 'Google Gemini API (gemini-3.8-flash)',
    category: 'AI Assistance',
    why: 'Generates plain-language delay explanations, parses unstructured carrier update text into milestones, drafts polite customer notices, and answers fleet questions using only verified rules-engine facts.',
  },
  {
    name: 'Leaflet + OpenStreetMap',
    category: 'Corridor Mapping',
    why: 'Renders interactive milestone-based route maps and completion markers cleanly without requiring paid map API keys.',
  },
  {
    name: 'Recharts',
    category: 'Fleet Analytics',
    why: 'Visualizes carrier delays, milestone stage bottlenecks, and delivery status distribution with responsive SVG charts.',
  },
  {
    name: 'Vitest',
    category: 'Automated Testing',
    why: 'Fast unit testing for the deterministic computeRisk engine, boundary conditions, and Gemini JSON parsing/caching logic.',
  },
];

const TEAM_MEMBERS: TeamMember[] = [
  { name: 'Bitavaram Abhinav Sai', rollNo: '247y1a05b8', email: 'bitavaram2006@gmail.com', phone: '+919640659007', phoneLabel: 'Call' },
  { name: 'Girod Manoj Kumar', rollNo: '247y1a05k6', email: 'manojgirod@gmail.com', phone: '+916305916452', phoneLabel: 'Call' },
  { name: 'Sandkatlawar SaiKiran', rollNo: '247y1a0599', email: 'sandkatlawarsaikiran@gmail.com', phone: '+918247508082', phoneLabel: 'Call' },
  { name: 'Mohd Fiaz', rollNo: '247y1a05k7', email: 'mdfaizfaiz@gmail.com', phone: '+918639184869', phoneLabel: 'Call' },
];

export function AboutPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1B1B24]">
          Technologies &amp; Team
        </h1>
        <p className="mt-1 text-sm text-[#464555]">
          Architecture choices behind TrackWise and the team who built it.
        </p>
      </div>

      {/* Team Members Section */}
      <section className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="border-b border-[#E4E1EE] pb-4">
          <h2 className="text-lg font-semibold text-[#1B1B24]">Team Members</h2>
          <p className="mt-0.5 text-xs text-[#777587]">
            TrackWise — Intelligent Shipment Tracking and Delivery Delay Management
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {TEAM_MEMBERS.map((member) => {
            const initials = member.name
              .split(' ')
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div
                key={member.rollNo}
                className="flex items-center gap-4 rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] p-4"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#3525CD] text-sm font-bold text-white">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#1B1B24]">
                    {member.name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#777587]">
                    Roll No: {member.rollNo}
                  </p>
                  <a
                    href={`mailto:${member.email}`}
                    className="mt-2 block truncate text-xs font-medium text-[#3525CD] hover:underline"
                  >
                    ✉ {member.email}
                  </a>
                  <a
                  href={`tel:${member.phone}`}
                  className="mt-0.5 block text-xs font-medium text-[#3525CD] hover:underline"
                  >
                    ☎ {member.phoneLabel}
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Technologies Used and Why */}
      <section className="rounded-2xl border border-[#E4E1EE] bg-white p-6 shadow-2xs">
        <div className="border-b border-[#E4E1EE] pb-4">
          <h2 className="text-lg font-semibold text-[#1B1B24]">
            Technologies Used &amp; Why
          </h2>
          <p className="mt-0.5 text-xs text-[#777587]">
            Selected for reliability, real-time responsiveness, and zero-GPS-hardware
            milestone intelligence.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {TECHNOLOGIES.map((tech) => (
            <div
              key={tech.name}
              className="rounded-xl border border-[#E4E1EE] bg-[#FCF8FF] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1B1B24]">
                  {tech.name}
                </h3>
                <span className="rounded-full bg-[#E2DFFF]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#3525CD]">
                  {tech.category}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#464555]">
                {tech.why}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
