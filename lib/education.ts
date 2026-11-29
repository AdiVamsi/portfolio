export type Degree = {
  degree: string;
  school: string;
  period: string;
  location: string;
  gpa?: string;
  summary: string;
  focus: string[];
};

export const degrees: Degree[] = [
  {
    degree: 'M.S., Information Technology',
    school: 'Webster University',
    period: 'Jan 2023 – May 2024',
    location: 'San Antonio, TX',
    gpa: '3.6/4.0',
    summary:
      'Software systems, data and analytics, and how IT gets run.',
    focus: ['Information Technology', 'Software systems', 'Data and analytics', 'IT management'],
  },
  {
    degree: 'B.Tech, Computer Science Engineering',
    school: 'GITAM Deemed University',
    period: 'Jun 2016 – Jun 2020',
    location: 'Hyderabad, India',
    summary:
      'The core of computer science, from algorithms to distributed systems.',
    focus: [
      'Algorithms',
      'Data structures',
      'OS',
      'Software engineering',
      'Databases',
      'Distributed systems',
    ],
  },
];

export const educationNote =
  'Computer science first, then a master’s in information technology.';
