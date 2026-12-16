// Bildunterschriften. pro: Szene zeigt Pro-Inhalte (nur in der normalen App markiert).
export const SCENES = ['home', 'lesson', 'calculus', 'table', 'trap', 'code', 'trigDark'];
export const CAP = {
  home: { pro: false, accent: '#2563eb',
    de: ['Funktionen verstehen –<br>Schritt für Schritt', 'Lernpfade und freier Explorer · Klasse 7 bis 13'],
    en: ['Understand functions,<br>step by step', 'Learning paths and a free explorer · grades 7 to 13'] },
  lesson: { pro: true, accent: '#15803d',
    de: ['Vermuten, entdecken,<br>merken, üben', 'Lernpfade führen selbstständig durch jede Funktionsklasse'],
    en: ['Guess, explore,<br>remember, practise', 'Learning paths guide students through each class of functions'] },
  calculus: { pro: true, accent: '#be185d',
    de: ['Ableitung und<br>Tangente live', 'Regler ziehen – Graph, Steigung und f′(x) folgen sofort'],
    en: ['Derivative and<br>tangent, live', 'Drag a slider – graph, slope and f′(x) follow instantly'] },
  table: { pro: false, accent: '#c2410c',
    de: ['Wertetabelle mit<br>Quotienten und Differenzen', 'Konstanter Quotient? Dann ist es exponentiell.'],
    en: ['Table of values with<br>ratios and differences', 'Constant ratio? Then it is exponential.'] },
  trap: { pro: false, accent: '#1d4ed8',
    de: ['Fehlersuche<br>mit Diagnose', 'Falsche Antworten zeigen typische Denkfehler – und erklären sie'],
    en: ['Spot the error,<br>with diagnosis', 'Wrong answers reflect typical misconceptions – and explain them'] },
  code: { pro: false, accent: '#1e40af',
    de: ['Ergebnis für<br>die Lehrkraft', 'Code oder QR-Code – ohne Konto, ohne Server'],
    en: ['Results for<br>the teacher', 'Code or QR code – no account, no server'] },
  trigDark: { pro: true, accent: '#0e7490',
    de: ['Bis in die<br>Oberstufe', 'Trigonometrie mit π-Achse, Wertetabelle und Dunkelmodus'],
    en: ['All the way to<br>upper secondary', 'Trigonometry on a π axis, value table and dark mode'] }
};
export const CHIP = {
  standard: { de: 'Kostenlos starten · Pro einmalig freischalten', en: 'Start free · unlock Pro once' },
  schule: { de: 'Schulversion · alle Funktionen inklusive', en: 'School edition · every feature included' }
};
export const PRO_TAG = { de: 'Mit Pro', en: 'With Pro' };
