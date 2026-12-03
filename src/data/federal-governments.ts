export const governmentSources = [
  {
    name: "CRISP",
    url: "https://www.crisp.be/fr/content/12-gouvernements-nationaux-et-federaux-depuis-1944",
  },
  {
    name: "Wikipédia",
    url: "https://fr.wikipedia.org/wiki/Liste_des_gouvernements_de_la_Belgique",
  },
] as const;

const governments = [
  { name: "Dehaene I", firstYear: 1992, lastYear: 1995, parties: ["CVP", "PS", "SP", "PSC"] },
  { name: "Dehaene II", firstYear: 1995, lastYear: 1999, parties: ["CVP", "PS", "SP", "PSC"] },
  { name: "Verhofstadt I", coalition: "coalitionRainbow", firstYear: 1999, lastYear: 2003, parties: ["VLD", "PS", "PRL-FDF-MCC", "SP", "Ecolo", "Agalev"] },
  { name: "Verhofstadt II", firstYear: 2003, lastYear: 2007, parties: ["VLD", "PS", "MR", "SP.A-Spirit"] },
  { name: "Verhofstadt III", firstYear: 2007, lastYear: 2008, parties: ["CD&V", "MR", "PS", "Open VLD", "CDH"] },
  { name: "Leterme I", firstYear: 2008, lastYear: 2008, parties: ["CD&V", "MR", "PS", "Open VLD", "CDH"] },
  { name: "Van Rompuy", firstYear: 2008, lastYear: 2009, parties: ["CD&V", "MR", "PS", "Open VLD", "CDH"] },
  { name: "Leterme II", firstYear: 2009, lastYear: 2011, parties: ["CD&V", "MR", "PS", "Open VLD", "CDH"] },
  { name: "Di Rupo", firstYear: 2011, lastYear: 2014, parties: ["PS", "CD&V", "MR", "Open VLD", "SP.A", "CDH"] },
  { name: "Michel I", coalition: "coalitionSwedish", firstYear: 2014, lastYear: 2018, parties: ["N-VA", "MR", "CD&V", "Open VLD"] },
  { name: "Michel II", firstYear: 2018, lastYear: 2019, parties: ["MR", "CD&V", "Open VLD"] },
  { name: "Wilmès I", firstYear: 2019, lastYear: 2020, parties: ["MR", "CD&V", "Open VLD"] },
  { name: "Wilmès II", firstYear: 2020, lastYear: 2020, parties: ["MR", "CD&V", "Open VLD"] },
  { name: "De Croo", coalition: "coalitionVivaldi", firstYear: 2020, lastYear: 2025, parties: ["PS", "MR", "Ecolo", "CD&V", "Open VLD", "SP.A", "Groen"] },
  { name: "De Wever", coalition: "coalitionArizona", firstYear: 2025, lastYear: 2026, parties: ["N-VA", "MR", "Les Engagés", "Vooruit", "CD&V"] },
] as const;

export function governmentsForYear(year: number) {
  return governments.filter((government) => government.firstYear <= year && government.lastYear >= year);
}
