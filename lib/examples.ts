// The "Start as a real person" menu on the Goal screen. Each one is a real persona from the kit (translated to English).
export type Example = {
  personaId: string;
  label: string;
  goal: string;
  have: string;
  /**
   * false: picking this persona on the Goal screen selects their survey and network but leaves
   * the fields empty, for typing the goal live in a demo. goal/have still feed the Demo bundle.
   */
  prefill?: false;
};

/** Default persona for Demo mode. */
export const DEMO_PERSONA = "R001";

/** Personas with a precomputed Demo-mode bundle (data/demo/<id>.json), default first. */
export const DEMO_PERSONAS: string[] = ["R001", "R076"];

export const DEMO_EXAMPLE: Example = {
  personaId: "R001",
  label: "Marisol T. · architect, Sevilla",
  goal: "Build a local network in Sevilla so my career doesn't depend on one US employer. I want to meet architects and project managers working for hotel chains and tourism developers, and find out who actually hires.",
  have: "13 years as an architect and project lead, 10 of them in Latin America. 5 years working remotely for US hotel builders, running design and procurement. A former boss who recommends me. I can mentor people on working remotely for US construction firms.",
};

export const EXAMPLES: Example[] = [
  {
    personaId: "R055",
    label: "Rebeca F. · nurse → teacher, Valencia",
    goal: "Start teaching in vocational health training (FP sanitaria) in Valencia, at least part-time, without going through public exams.",
    have: "Years as a blood bank nurse, a fresh certificate to teach vocational training for employment, and a lot of hands-on clinical experience to share.",
  },
  {
    personaId: "R127",
    label: "Xosé Manuel R. · foundry engineer, Vigo",
    goal: "At 59, with layoffs coming, move into the workshops building parts for offshore wind around the Vigo estuary instead of retiring early.",
    have: "Decades of deep foundry process engineering. Knows casting quality and production inside out, and has a few contacts from the industry in Galicia.",
  },
  {
    personaId: "R181",
    label: "Hannah B. · UX designer, Barcelona",
    goal: "Build a real life and network in Barcelona after moving from England: local designers to talk to, and someone senior who can tell me what fair pay looks like here.",
    have: "UX experience from a London agency, now at a Barcelona startup. Learning Spanish. Happy to help others with portfolio reviews and agency-to-startup moves.",
  },
  {
    personaId: "R076",
    label: "Sergio T. · audiovisual producer → fiction, Madrid",
    prefill: false, // his goal is typed live during the demo
    goal: "Break into TV fiction. I want to meet heads of production and production coordinators who are putting series crews together, and get a first chance as their trusted second, even on a small project. My target companies are Brújula Media and Panbarel Producciones.",
    have: "6 years in production: assistant, then head of production at a small company doing events, music videos and theatre, plus podcast production on the side. A master's in executive production. A close, trusted network in Madrid's culture and media scene. I can mentor people on running events and theatre productions on a tiny budget, introduce people from my network, and offer paid gigs.",
  },
];

/** The goal-screen example for a persona (the demo one included). */
export function exampleFor(personaId: string): Example | undefined {
  return [DEMO_EXAMPLE, ...EXAMPLES].find((e) => e.personaId === personaId);
}
