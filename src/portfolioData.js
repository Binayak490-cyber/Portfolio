// Everything you can read on the site lives here. Edit this file only.
// `at` is where on the ride (0 to 1) a stop sits.
// Leave any link as '' to hide it.

export const profile = {
  name: 'Binayak Das',
  role: 'Open source contributor and backend developer',
  location: 'Bengaluru, India',
  email: 'binayak490@gmail.com',
  // Formspree form id (the part after formspree.io/f/). Empty = Send falls back to email.
  formspree: 'xppdvbop',
  resume: '/Binayak_Das_Resume.pdf',
  // Public "Downloaded 500+ times" line under the resume button. Off for now: downloads are
  // counted privately (see /api/stats). To show it later, set show: true here AND add
  // RESUME_PUBLIC=1 in Vercel. It stays hidden until the count reaches min.
  resumeCount: { show: false, min: 500 },
}

export const stops = [
  {
    id: 'about',
    at: 0.2,
    nav: 'About',
    sign: 'ABOUT',
    title: 'Binayak Das',
    bio: [
      'I like seeing something work end to end, which is how I ended up in backend systems and CLI tools. I contribute to Debezium, OpenMRS, Scala 3, Kestra, Filament and Checkstyle, with 60+ pull requests merged.',
      'I study Computer Science (AI & ML) at Polaris School of Technology. Before that I played cricket for the U-15 Bengal side.',
    ],
    // Stat bars on the player card. fill: how full the bar is (0 to 1).
    facts: [
      { value: '60+', label: 'merged PRs', fill: 0.85 },
      { value: 'GSoC 2026', label: 'Debezium', fill: 1 },
      { value: 'Zonal Rank 1', label: 'International Informatics Olympiad', fill: 1 },
    ],
  },
  {
    id: 'experience',
    at: 0.4,
    nav: 'Experience',
    sign: 'EXPERIENCE',
    title: 'Experience',
    blurb: 'My quest log. Click a quest for the full story.',
    // status: 'done' or 'ongoing'
    roles: [
      {
        role: 'Google Summer of Code 2026',
        org: 'Debezium · JBoss Community (Red Hat)',
        when: 'May – Aug 2026',
        status: 'done',
        // Shown in the details panel when this role is clicked.
        points: [
          'Built the Debezium CLI, one command line for the whole CDC pipeline lifecycle.',
          'Shipped commands to manage connectors, connections and transforms.',
          'Added multi-environment switching, project scaffolding and validation (init, validate).',
          'Built container images straight from the CLI with build --image.',
          'Presented the project at the Debezium GSoC 2026 showcase.',
        ],
        stats: [{ value: '~350', label: 'hours' }, { value: '12', label: 'weeks' }, { value: '1', label: 'showcase talk' }],
        tags: ['Java', 'Quarkus', 'JBang', 'CDC', 'Docker'],
        links: [
          { label: 'CLI on GitHub', url: 'https://github.com/debezium/jbang-catalog' },
          { label: 'Showcase talk', url: 'https://www.youtube.com/live/Q46slutMeSA?t=2220' },
        ],
        text: 'Built the Debezium CLI (~350 hours): connector, connection and transform commands, with Debezium maintainers and IBM engineers. Invited to pilot a Commonhaus mentorship program.',
      },
      {
        role: 'Open source contributor',
        org: 'Debezium, OpenMRS, Scala 3, Kestra, Filament, Checkstyle',
        when: '2025 – present',
        status: 'ongoing',
        points: [
          'Merged 60+ pull requests across six open source organizations.',
          'Led the DBZ-453 connector-configuration migration across the non-core connector repositories.',
          'Set the re-bucketing convention used for its most complex case, Spanner.',
          'Work spans bug fixes, features and migrations, through code review and design discussion with maintainers.',
        ],
        stats: [{ value: '60+', label: 'merged PRs' }, { value: '6', label: 'organizations' }, { value: '2025', label: 'since' }],
        tags: ['Java', 'Scala 3', 'Git', 'GitHub'],
        links: [{ label: 'My merged PRs', url: 'https://github.com/search?q=author%3ABinayak490-cyber+is%3Apr+is%3Amerged&type=pullrequests' }],
        text: '60+ merged PRs. Led the DBZ-453 connector-config migration across non-core connector repos and set the convention used for Spanner.',
      },
      {
        role: 'Independent research',
        org: 'CDC connector failure-diagnosis benchmark',
        when: 'Sept 2026',
        status: 'done',
        points: [
          'Designed a benchmark for silent CDC failures, a layer DBA-Bench, AIOpsLab and ITBench miss.',
          'Blind pilot on real Debezium bugs across 4 databases: 8/8 root causes, every fix minimal.',
          'On a still-unresolved Vitess schema-ordering race, matched the only expert fix proposal on record.',
          'Three design rules: interactive diagnosis, difficulty screening and contamination control.',
          'Planned: 40–60 real cases, an interactive agent harness and a scoring rubric.',
        ],
        stats: [{ value: '8/8', label: 'root causes found' }, { value: '12', label: 'real cases tested' }, { value: '3', label: 'design findings' }],
        tags: ['CDC', 'Debezium', 'Kafka Connect', 'AI agents', 'Benchmarks'],
        links: [{ label: 'Read the proposal', url: '/Binayak_Das_Research_Proposal.pdf', file: true }],
        text: 'A reliability benchmark for how well AI agents diagnose silent CDC pipeline failures, piloted on real Debezium bugs.',
      },
    ],
  },
  {
    id: 'skills',
    at: 0.6,
    nav: 'Skills',
    sign: 'SKILLS',
    title: 'Skills & tech stack',
    blurb: 'My inventory. Hover an item to inspect it.',
    groups: [
      { name: 'Languages', items: ['Java', 'Python', 'JavaScript', 'TypeScript', 'SQL'] },
      { name: 'Tools & platforms', items: ['Quarkus', 'Docker', 'PostgreSQL', 'Git', 'GitHub', 'Postman'] },
      { name: 'Libraries', items: ['NumPy', 'Pandas', 'Matplotlib'] },
      { name: 'Open source', items: ['Debezium', 'OpenMRS', 'Scala 3', 'Kestra', 'Filament', 'Checkstyle'] },
    ],
  },
  {
    id: 'projects',
    at: 0.8,
    nav: 'Projects',
    sign: 'PROJECTS',
    title: 'Featured projects',
    blurb: 'A few things I have built and shipped. Hover the folder, then pick a card to look inside.',
    // Each project opens as a file in the folder. demo: add a live link when one is deployed.
    projects: [
      {
        title: 'Debezium CLI',
        description: 'One command line for the whole CDC pipeline lifecycle. Built during Google Summer of Code 2026.',
        tags: ['Java', 'Quarkus', 'CDC'],
        icon: 'terminal',
        short: 'Debezium CLI',
        color: '#d9913a',
        stamp: 'GSoC 2026',
        ink: '#b8322a',
        snippet: ['$ debezium init', '$ debezium build', '✓ config valid'],
        role: 'Google Summer of Code 2026 · Debezium (Red Hat)',
        points: [
          'Commands to manage connectors, connections and transforms',
          'Multi-environment switching, plus init and validate for project setup',
          'Container image builds with build --image',
        ],
        demo: '',
        github: 'https://github.com/debezium/jbang-catalog',
      },
      {
        title: 'Fraud Detection Rule Engine',
        description: 'Configurable rules that return an explainable allow, review or block decision. I built the rule engine and backend.',
        tags: ['TypeScript', 'Express', 'PostgreSQL'],
        icon: 'shield',
        short: 'Fraud Engine',
        color: '#4a8fd1',
        stamp: 'Team',
        ink: '#2c55a0',
        snippet: ['amount > 50k', 'velocity > 5/min', '→ REVIEW'],
        role: 'Team project · FinTech',
        points: [
          'Rule engine with threshold, temporal and velocity checks',
          'Weighted risk scoring into ALLOW / REVIEW / BLOCK decisions',
          'Explainable rule traces; rules change through the API, not code',
        ],
        demo: '',
        github: 'https://github.com/varunkumar-22/Fraud-Detection-Rule-Engine-FinTech-',
      },
      {
        title: 'Local Mock API Server',
        description: '12 configurable REST endpoints with hot reload and simulated latency and failures.',
        tags: ['Python', 'JavaScript'],
        icon: 'server',
        short: 'Mock API',
        color: '#4fa35e',
        stamp: 'Solo',
        ink: '#2a7a4b',
        snippet: ['GET /users 200', 'POST /pay 503', '~120ms latency'],
        role: 'Solo project',
        points: [
          '12 REST endpoints driven by a JSON config',
          'Hot reload whenever the config changes',
          'Simulated latency and failure rates to test frontend resilience',
        ],
        demo: '',
        github: 'https://github.com/Binayak490-cyber/Local-Mock-API-Server-',
      },
    ],
  },
  {
    id: 'contact',
    at: 0.96,
    nav: 'Contact',
    sign: 'CONTACT',
    title: 'Say hello',
    blurb: 'Have a project, a role or a bug worth chasing? Send me a note.',
    socials: [
      { name: 'GitHub', url: 'https://github.com/Binayak490-cyber' },
      { name: 'LinkedIn', url: 'https://www.linkedin.com/in/binayak-das01/' },
      { name: 'X', url: 'https://x.com/Binayak_Das01' },
    ],
  },
]
