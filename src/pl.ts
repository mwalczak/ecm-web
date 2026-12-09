/**
 * Polish for the interface, keyed by the English in `t()`. Plurals (from `tn()`) are keyed by the English plural and
 * give three forms: 1, 2–4 (but not 12–14), and the rest.
 */
export const PL: Record<string, string | [string, string, string]> = {
  // Dates and names
  'due today': 'termin dziś',
  'due tomorrow': 'termin jutro',
  'due {date}': 'termin {date}',
  'due in {n} days': ['termin za {n} dzień', 'termin za {n} dni', 'termin za {n} dni'],
  '{n} days overdue': ['{n} dzień po terminie', '{n} dni po terminie', '{n} dni po terminie'],
  'No name': 'Bez imienia',

  // Errors
  'This page doesn’t exist.': 'Ta strona nie istnieje.',
  'Go home': 'Wróć na start',
  'Your key is not valid any more. Sign in again.': 'Twój klucz jest już nieważny. Zaloguj się ponownie.',
  'Too many requests. Wait a moment and try again.': 'Za dużo zapytań. Poczekaj chwilę i spróbuj ponownie.',
  'Something went wrong on the server. Try again in a moment.':
    'Coś poszło nie tak po stronie serwera. Spróbuj za chwilę.',
  "Can't reach the server. Check your connection.": 'Brak połączenia z serwerem. Sprawdź internet.',
  'Something went wrong.': 'Coś poszło nie tak.',
  Loading: 'Ładowanie',

  // Menu
  Main: 'Główne',
  Menu: 'Menu',
  'Sign out': 'Wyloguj się',
  Profile: 'Profil',
  '{name}: profile and keys': '{name}: profil i klucze',
  'My lessons': 'Moje lekcje',
  Lessons: 'Lekcje',
  Progress: 'Postępy',
  Exercises: 'Ćwiczenia',
  Links: 'Linki',
  Language: 'Język',

  // Sign in
  'Sign in': 'Zaloguj się',
  'Use your Google account. New here? Signing in with Google lets you join as a student.':
    'Użyj konta Google. Jesteś tu pierwszy raz? Logując się przez Google, dołączysz jako uczeń.',
  'Paste the personal key from your welcome e-mail. It starts with':
    'Wklej osobisty klucz z e-maila powitalnego. Zaczyna się od',
  'Your key': 'Twój klucz',
  'Sign in with a key': 'Zaloguj się kluczem',
  'No key? Ask your teacher to add you.': 'Nie masz klucza? Poproś nauczyciela, żeby cię dodał.',
  'Checking…': 'Sprawdzam…',

  // Home
  'Hello, {name}!': 'Cześć, {name}!',
  'Hello!': 'Cześć!',
  'Your exercises, soonest due first.': 'Twoje ćwiczenia, od najbliższego terminu.',
  'To do': 'Do zrobienia',
  'Waiting for review': 'Czeka na sprawdzenie',
  Done: 'Gotowe',
  'Recently done': 'Ostatnio zrobione',
  'Nothing finished yet.': 'Jeszcze nic nie skończone.',
  Start: 'Zacznij',
  Open: 'Otwórz',
  'last tried {date}': 'ostatnio {date}',
  'No level': 'Bez poziomu',
  Level: 'Poziom',

  // Exercises
  'Search titles': 'Szukaj w tytułach',
  'All categories': 'Wszystkie kategorie',
  'Choose a category': 'Wybierz kategorię',
  Category: 'Kategoria',
  Subcategory: 'Podkategoria',
  'All in {name}': 'Wszystko w: {name}',
  'All levels': 'Wszystkie poziomy',
  'No exercises match.': 'Brak pasujących ćwiczeń.',
  'No exercises yet.': 'Nie ma jeszcze ćwiczeń.',
  'Show more': 'Pokaż więcej',
  '{n} questions': ['{n} pytanie', '{n} pytania', '{n} pytań'],
  '{n} attempts': ['{n} podejście', '{n} podejścia', '{n} podejść'],
  'Your attempts': 'Twoje podejścia',
  'Open the recording': 'Otwórz nagranie',
  'Your answer': 'Twoja odpowiedź',
  'Write your answer': 'Napisz odpowiedź',
  'Show a hint': 'Pokaż podpowiedź',
  '{answered} of {total} answered': 'Odpowiedzi: {answered} z {total}',
  'Check my answers': 'Sprawdź odpowiedzi',
  '{n} questions unanswered. Unanswered questions count as wrong. Submit anyway?': [
    '{n} pytanie bez odpowiedzi. Pytania bez odpowiedzi liczą się jako błędne. Wysłać mimo to?',
    '{n} pytania bez odpowiedzi. Pytania bez odpowiedzi liczą się jako błędne. Wysłać mimo to?',
    '{n} pytań bez odpowiedzi. Pytania bez odpowiedzi liczą się jako błędne. Wysłać mimo to?',
  ],

  // Results
  'Checked! Your teacher will look at the open answers.': 'Sprawdzone! Nauczyciel obejrzy odpowiedzi otwarte.',
  'Perfect score!': 'Wszystko dobrze!',
  'Great work!': 'Świetna robota!',
  'Done. Go through the mistakes below.': 'Gotowe. Przejrzyj błędy poniżej.',
  'Submitted {date}': 'Wysłane {date}',
  'Try again': 'Spróbuj ponownie',
  '{n} to review': '{n} do sprawdzenia',
  Correct: 'Dobrze',
  Wrong: 'Źle',
  'Waiting for teacher': 'Czeka na nauczyciela',
  'no answer': 'brak odpowiedzi',
  Example: 'Przykład',
  Answer: 'Odpowiedź',
  Skill: 'Umiejętność',
  Why: 'Dlaczego',
  Note: 'Uwaga',
  'Note for {language} speakers': 'Uwaga (język {language})',
  Teacher: 'Nauczyciel',

  // Progress
  "How you're doing, and the mistakes worth another look.": 'Jak ci idzie i błędy, do których warto wrócić.',
  'Your mistakes': 'Twoje błędy',
  'No answers yet. Progress shows up after the first exercise.':
    'Nie ma jeszcze odpowiedzi. Postępy pojawią się po pierwszym ćwiczeniu.',
  answers: 'odpowiedzi',
  correct: 'poprawnych',
  mistakes: 'błędów',
  'waiting for review': 'czeka na sprawdzenie',
  'By category': 'Według kategorii',
  '{n} answers': ['{n} odpowiedź', '{n} odpowiedzi', '{n} odpowiedzi'],
  'last {date}': 'ostatnio {date}',
  'Skills to work on': 'Umiejętności do poprawy',
  'No skills tagged yet.': 'Brak oznaczonych umiejętności.',
  '{wrong} wrong of {answered}': '{wrong} błędnych z {answered}',
  'last wrong {date}': 'ostatni błąd {date}',
  'No mistakes yet.': 'Jeszcze żadnych błędów.',

  // Links
  General: 'Ogólne',
  'Pages your teacher recommends: reading, listening, dictionaries and more.':
    'Strony polecane przez nauczyciela: czytanie, słuchanie, słowniki i więcej.',
  'For my level ({level})': 'Dla mojego poziomu ({level})',
  'Nothing for your level yet. Try “All levels”.': 'Nic jeszcze dla twojego poziomu. Sprawdź „Wszystkie poziomy”.',
  'Nothing shared yet.': 'Nic jeszcze nie udostępniono.',
  Read: 'Przeczytane',
  Undo: 'Cofnij',
  'Mark as read': 'Oznacz jako przeczytane',

  // Profile
  'The language of menus and buttons. Exercises stay in English.':
    'Język menu i przycisków. Ćwiczenia zostają po angielsku.',
  'About you': 'O tobie',
  Name: 'Imię i nazwisko',
  'Native language': 'Język ojczysty',
  'code, e.g. pl': 'kod, np. pl',
  'Your goals': 'Twoje cele',
  'what you need English for; exercises are made with this in mind':
    'do czego potrzebujesz angielskiego; ćwiczenia są pod to przygotowywane',
  Save: 'Zapisz',
  Saved: 'Zapisano',

  // Keys
  'API keys': 'Klucze API',
  'Give a key to an AI agent so it can read your history and prepare exercises.':
    'Daj klucz agentowi AI, żeby mógł czytać twoją historię i przygotowywać ćwiczenia.',
  'Agents read': 'Agenci korzystają z',
  'the student guide': 'przewodnika dla uczniów',
  'Use one key per agent and revoke any you no longer use.':
    'Używaj osobnego klucza dla każdego agenta i unieważniaj te, których już nie używasz.',
  'Copy the new key now': 'Skopiuj nowy klucz teraz',
  'it won’t be shown again.': 'nie zostanie pokazany ponownie.',
  Copy: 'Kopiuj',
  Copied: 'Skopiowano',
  'Unnamed key': 'Klucz bez nazwy',
  'Created {date}': 'Utworzony {date}',
  'last used {date}': 'ostatnio użyty {date}',
  'Revoke “{name}”? Anything using it stops working.':
    'Unieważnić „{name}”? Wszystko, co go używa, przestanie działać.',
  Revoke: 'Unieważnij',
  "What it's for, e.g. Claude agent": 'Do czego służy, np. agent Claude',
  'Key name': 'Nazwa klucza',
  'New key': 'Nowy klucz',
  'Key revoked': 'Klucz unieważniony',

  // Key words and vocabulary
  'Highlighted words are worth learning at this level: tap one to see what it means. Tap any other word to add it to your vocabulary, or select several words to add a phrase.':
    'Wyróżnione słowa warto znać na tym poziomie: stuknij, żeby zobaczyć znaczenie. Stuknij dowolne inne słowo, żeby dodać je do swoich słówek, albo zaznacz kilka słów, żeby dodać wyrażenie.',
  'The reading': 'Tekst',
  Close: 'Zamknij',
  Vocabulary: 'Słówka',
  'Add to my vocabulary': 'Dodaj do moich słówek',
  'Added to your vocabulary': 'Dodano do twoich słówek',
  'Already in your vocabulary': 'To słowo już jest na twojej liście',
  'In your vocabulary': 'Na twojej liście',
  'Words you want to remember. Practise a few every day.':
    'Słowa, które chcesz zapamiętać. Powtarzaj kilka każdego dnia.',
  Practice: 'Powtórka',
  '{n} words to practise today.': [
    '{n} słowo do powtórki na dziś.',
    '{n} słowa do powtórki na dziś.',
    '{n} słów do powtórki na dziś.',
  ],
  'Nothing to practise today. Add words from readings, or below.':
    'Na dziś nie ma nic do powtórki. Dodaj słowa z tekstów albo poniżej.',
  'Practise now': 'Powtarzaj',
  'Add a word': 'Dodaj słowo',
  'Word or phrase': 'Słowo lub wyrażenie',
  Meaning: 'Znaczenie',
  'a sentence with the word': 'zdanie z tym słowem',
  Add: 'Dodaj',
  'No words yet. Tap highlighted words in readings to add them.':
    'Nie masz jeszcze słówek. Stuknij wyróżnione słowa w tekstach, żeby je dodać.',
  'Known: {stage} of 5': 'Opanowane: {stage} z 5',
  'to practise': 'do powtórki',
  'added {date}': 'dodane {date}',
  'forgotten {n} times': ['zapomniane {n} raz', 'zapomniane {n} razy', 'zapomniane {n} razy'],
  Edit: 'Edytuj',
  Cancel: 'Anuluj',
  Remove: 'Usuń',
  'Remove “{word}”?': 'Usunąć „{word}”?',
  '{done} of {total} done': 'Zrobione: {done} z {total}',
  Stop: 'Zakończ',
  'Do you remember what it means? Think first, then check.': 'Pamiętasz, co znaczy? Najpierw pomyśl, potem sprawdź.',
  'Show the meaning': 'Pokaż znaczenie',
  'No meaning saved. Do you remember what it means?': 'Brak zapisanego znaczenia. Pamiętasz, co znaczy?',
  'Not yet': 'Jeszcze nie',
  'I remembered': 'Pamiętam',
  Rewrite: 'Do poprawy',
  'Earlier answers ({n})': [
    'Wcześniejsza odpowiedź ({n})',
    'Wcześniejsze odpowiedzi ({n})',
    'Wcześniejsze odpowiedzi ({n})',
  ],
  'Sent to your teacher': 'Wysłano do nauczyciela',
  'Your teacher marked this wrong. Read the comment and write it again:':
    'Nauczyciel oznaczył to jako błąd. Przeczytaj komentarz i napisz jeszcze raz:',
  'Send the new answer': 'Wyślij nową odpowiedź',
  'Rewrite your answers': 'Popraw swoje odpowiedzi',
  'Your teacher marked these wrong. Read the comment and try again.':
    'Nauczyciel oznaczył je jako błędne. Przeczytaj komentarz i spróbuj jeszcze raz.',
  'Test yourself': 'Sprawdź się',
  'An exercise with the words you have practised least so far.': 'Ćwiczenie ze słówek najrzadziej dotąd powtarzanych.',
  Words: 'Słówka',
  'Done for today!': 'Na dziś gotowe!',
  'You remembered {remembered} of {total}.': 'Zapamiętane: {remembered} z {total}.',
  'The others come back tomorrow.': 'Pozostałe wrócą jutro.',
  'Back to my vocabulary': 'Wróć do słówek',
  'Word bank': 'Bank słów',
  'Drag a word into a gap, or tap it:': 'Przeciągnij słowo do luki albo je dotknij:',
  'Choose any exercise to practise. Your teacher sees how it went.':
    'Wybierz dowolne ćwiczenie i poćwicz. Nauczyciel zobaczy, jak poszło.',
  'All exercises': 'Wszystkie ćwiczenia',
  Mine: 'Moje',
  'Choose an exercise': 'Wybierz ćwiczenie',
  'Nothing assigned right now. Choose any exercise below to practise.':
    'Na razie nic nie jest zadane. Wybierz poniżej dowolne ćwiczenie i poćwicz.',
  'Your AI agent': 'Twój agent AI',
  'Practise between lessons with an AI agent that can browse the web (e.g. Claude or ChatGPT). Copy this prompt and paste it into the agent: your key is already in it.':
    'Ćwicz między lekcjami z agentem AI, który ma dostęp do internetu (np. Claude albo ChatGPT). Skopiuj to polecenie i wklej je agentowi: Twój klucz już w nim jest.',
  'Prompt for your agent': 'Polecenie dla agenta',
  'Copy prompt': 'Kopiuj polecenie',
  'Prompt copied': 'Skopiowano polecenie',
  'Copy key only': 'Kopiuj sam klucz',
  'Key copied': 'Skopiowano klucz',
  'Your key can no longer be shown. Reset it to get a new one.':
    'Tego klucza nie da się już pokazać. Zresetuj go, żeby dostać nowy.',
  'The agent follows': 'Agent korzysta z',
  'the full instructions for agents': 'pełnej instrukcji dla agentów',
  'It can do your exercises with you, check your answers, make new exercises on anything you want to practise and build your vocabulary. Your teacher sees everything it does.':
    'Może robić z Tobą ćwiczenia, sprawdzać odpowiedzi, przygotowywać nowe ćwiczenia z tego, co chcesz poćwiczyć, i rozwijać Twoje słownictwo. Nauczyciel widzi wszystko, co robi.',
  'Keep this key private.': 'Nie udostępniaj tego klucza.',
  'Anyone who has it can open your profile, see your answers and act as you. Paste it only into agents you trust. If you think it has leaked, reset it: the old key stops working at once.':
    'Każdy, kto go ma, może otworzyć Twój profil, zobaczyć Twoje odpowiedzi i działać w Twoim imieniu. Wklejaj go tylko zaufanym agentom. Jeśli myślisz, że wyciekł, zresetuj go: stary klucz od razu przestanie działać.',
  'Reset key': 'Resetuj klucz',
  'Reset your key? Agents using the old one stop working until you give them the new prompt.':
    'Zresetować klucz? Agenci ze starym kluczem przestaną działać, dopóki nie dasz im nowego polecenia.',
  'New key made. The old one no longer works: paste the new prompt into your agent.':
    'Nowy klucz gotowy. Stary już nie działa: wklej agentowi nowe polecenie.',
};
