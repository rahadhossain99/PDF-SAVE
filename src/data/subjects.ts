import { ChapterDefinition, PdfTag, SubjectDefinition, SubjectId } from '../types';

export const PDF_TAG_META: Record<
  PdfTag,
  { labelBn: string; labelEn: string; tone: 'primary' | 'secondary' | 'tertiary' | 'neutral' }
> = {
  handnote: { labelBn: 'হ্যান্ডনোট', labelEn: 'Handnote', tone: 'primary' },
  cq: { labelBn: 'সিকিউ (CQ)', labelEn: 'CQ', tone: 'secondary' },
  mcq: { labelBn: 'এমসিকিউ (MCQ)', labelEn: 'MCQ', tone: 'tertiary' },
  book: { labelBn: 'পাঠ্যবই', labelEn: 'Textbook', tone: 'primary' },
  testpaper: { labelBn: 'টেস্ট পেপার', labelEn: 'Test Paper', tone: 'secondary' },
  suggestion: { labelBn: 'সাজেশন', labelEn: 'Suggestion', tone: 'tertiary' },
  formula: { labelBn: 'সূত্র ও শর্টকাট', labelEn: 'Formulas', tone: 'primary' },
  other: { labelBn: 'অন্যান্য', labelEn: 'Other', tone: 'neutral' }
};

function makeChapter(
  subjectId: SubjectId,
  order: number,
  ordinalBn: string,
  titleBn: string,
  titleEn: string
): ChapterDefinition {
  return {
    id: `${subjectId}-ch-${order}`,
    order,
    ordinalBn,
    titleBn,
    titleEn
  };
}

export const HSC_SUBJECTS: SubjectDefinition[] = [
  {
    id: 'bio-1',
    shortNameBn: 'জীববিজ্ঞান ১ম',
    fullNameBn: 'জীববিজ্ঞান ১ম পত্র',
    paperLabelBn: '১ম পত্র · উদ্ভিদবিজ্ঞান',
    groupBn: 'জীববিজ্ঞান',
    nameEn: 'Biology 1st Paper (Botany)',
    iconKey: 'leaf-cell',
    accentHex: '#2E8B22',
    containerHex: '#E3F3DF',
    onContainerHex: '#12410C',
    darkContainerHex: '#1C3B17',
    darkOnContainerHex: '#C2F0B9',
    chapters: [
      makeChapter('bio-1', 1, '১ম অধ্যায়', 'কোষ ও এর গঠন', 'Cell and Its Structure'),
      makeChapter('bio-1', 2, '২য় অধ্যায়', 'কোষ বিভাজন', 'Cell Division'),
      makeChapter('bio-1', 3, '৩য় অধ্যায়', 'কোষ রসায়ন', 'Cell Chemistry'),
      makeChapter('bio-1', 4, '৪র্থ অধ্যায়', 'অণুজীব', 'Microorganisms'),
      makeChapter('bio-1', 5, '৫ম অধ্যায়', 'শৈবাল ও ছত্রাক', 'Algae and Fungi'),
      makeChapter('bio-1', 6, '৬ষ্ঠ অধ্যায়', 'ব্রায়োফাইটা ও টেরিডোফাইটা', 'Bryophyta and Pteridophyta'),
      makeChapter('bio-1', 7, '৭ম অধ্যায়', 'নগ্নবীজী ও আবৃতবীজী উদ্ভিদ', 'Gymnosperms and Angiosperms'),
      makeChapter('bio-1', 8, '৮ম অধ্যায়', 'টিস্যু ও টিস্যুতন্ত্র', 'Tissue and Tissue System'),
      makeChapter('bio-1', 9, '৯ম অধ্যায়', 'উদ্ভিদ শারীরতত্ত্ব', 'Plant Physiology'),
      makeChapter('bio-1', 10, '১০ম অধ্যায়', 'উদ্ভিদ প্রজনন', 'Plant Reproduction'),
      makeChapter('bio-1', 11, '১১শ অধ্যায়', 'জীবপ্রযুক্তি', 'Biotechnology'),
      makeChapter('bio-1', 12, '১২শ অধ্যায়', 'জীবের পরিবেশ, বিস্তার ও সংরক্ষণ', 'Environment, Distribution & Conservation')
    ]
  },
  {
    id: 'bio-2',
    shortNameBn: 'জীববিজ্ঞান ২য়',
    fullNameBn: 'জীববিজ্ঞান ২য় পত্র',
    paperLabelBn: '২য় পত্র · প্রাণিবিজ্ঞান',
    groupBn: 'জীববিজ্ঞান',
    nameEn: 'Biology 2nd Paper (Zoology)',
    iconKey: 'dna-helix',
    accentHex: '#0F766E',
    containerHex: '#DCF4F0',
    onContainerHex: '#083D38',
    darkContainerHex: '#133C38',
    darkOnContainerHex: '#A7F3D0',
    chapters: [
      makeChapter('bio-2', 1, '১ম অধ্যায়', 'প্রাণীর বিভিন্নতা ও শ্রেণিবিন্যাস', 'Animal Diversity and Classification'),
      makeChapter('bio-2', 2, '২য় অধ্যায়', 'প্রাণীর পরিচিতি (হাইড্রা, ঘাসফড়িং, রুই মাছ)', 'Introduction to Animals'),
      makeChapter('bio-2', 3, '৩য় অধ্যায়', 'মানব শারীরতত্ত্ব: পরিপাক ও শোষণ', 'Digestion and Absorption'),
      makeChapter('bio-2', 4, '৪র্থ অধ্যায়', 'মানব শারীরতত্ত্ব: রক্ত ও সঞ্চালন', 'Blood and Circulation'),
      makeChapter('bio-2', 5, '৫ম অধ্যায়', 'মানব শারীরতত্ত্ব: শ্বাসক্রিয়া ও শ্বসন', 'Breathing and Respiration'),
      makeChapter('bio-2', 6, '৬ষ্ঠ অধ্যায়', 'মানব শারীরতত্ত্ব: বর্জ্য ও নিষ্কাশন', 'Waste and Excretion'),
      makeChapter('bio-2', 7, '৭ম অধ্যায়', 'মানব শারীরতত্ত্ব: চলন ও অঙ্গচালনা', 'Locomotion and Movement'),
      makeChapter('bio-2', 8, '৮ম অধ্যায়', 'মানব শারীরতত্ত্ব: সমন্বয় ও নিয়ন্ত্রণ', 'Coordination and Control'),
      makeChapter('bio-2', 9, '৯ম অধ্যায়', 'মানব জীবনের ধারাবাহিকতা', 'Continuity of Human Life'),
      makeChapter('bio-2', 10, '১০ম অধ্যায়', 'মানবদেহের প্রতিরক্ষা', 'Immunity of Human Body'),
      makeChapter('bio-2', 11, '১১শ অধ্যায়', 'জিনতত্ত্ব ও বিবর্তন', 'Genetics and Evolution'),
      makeChapter('bio-2', 12, '১২শ অধ্যায়', 'প্রাণীর আচরণ', 'Animal Behavior')
    ]
  },
  {
    id: 'phy-1',
    shortNameBn: 'পদার্থবিজ্ঞান ১ম',
    fullNameBn: 'পদার্থবিজ্ঞান ১ম পত্র',
    paperLabelBn: '১ম পত্র · বলবিদ্যা ও তরঙ্গ',
    groupBn: 'পদার্থবিজ্ঞান',
    nameEn: 'Physics 1st Paper',
    iconKey: 'atom-orbit',
    accentHex: '#3949AB',
    containerHex: '#E4E7F9',
    onContainerHex: '#18215C',
    darkContainerHex: '#21295C',
    darkOnContainerHex: '#C5CAE9',
    chapters: [
      makeChapter('phy-1', 1, '১ম অধ্যায়', 'ভৌত জগৎ ও পরিমাপ', 'Physical World and Measurement'),
      makeChapter('phy-1', 2, '২য় অধ্যায়', 'ভেক্টর', 'Vector'),
      makeChapter('phy-1', 3, '৩য় অধ্যায়', 'গতিবিদ্যা', 'Dynamics'),
      makeChapter('phy-1', 4, '৪র্থ অধ্যায়', 'নিউটনীয় বলবিদ্যা', 'Newtonian Mechanics'),
      makeChapter('phy-1', 5, '৫ম অধ্যায়', 'কাজ, শক্তি ও ক্ষমতা', 'Work, Energy and Power'),
      makeChapter('phy-1', 6, '৬ষ্ঠ অধ্যায়', 'মহাকর্ষ ও অভিকর্ষ', 'Gravitation and Gravity'),
      makeChapter('phy-1', 7, '৭ম অধ্যায়', 'পদার্থের গাঠনিক ধর্ম', 'Structural Properties of Matter'),
      makeChapter('phy-1', 8, '৮ম অধ্যায়', 'পর্যাবৃত্তিক গতি', 'Periodic Motion'),
      makeChapter('phy-1', 9, '৯ম অধ্যায়', 'তরঙ্গ', 'Waves'),
      makeChapter('phy-1', 10, '১০ম অধ্যায়', 'আদর্শ গ্যাস ও গ্যাসের গতিতত্ত্ব', 'Ideal Gas and Kinetic Theory')
    ]
  },
  {
    id: 'phy-2',
    shortNameBn: 'পদার্থবিজ্ঞান ২য়',
    fullNameBn: 'পদার্থবিজ্ঞান ২য় পত্র',
    paperLabelBn: '২য় পত্র · তড়িৎ ও আধুনিক',
    groupBn: 'পদার্থবিজ্ঞান',
    nameEn: 'Physics 2nd Paper',
    iconKey: 'wave-bolt',
    accentHex: '#00838F',
    containerHex: '#DCF2F5',
    onContainerHex: '#003F45',
    darkContainerHex: '#103D42',
    darkOnContainerHex: '#A7EEF5',
    chapters: [
      makeChapter('phy-2', 1, '১ম অধ্যায়', 'তাপগতিবিদ্যা', 'Thermodynamics'),
      makeChapter('phy-2', 2, '২য় অধ্যায়', 'স্থির তড়িৎ', 'Static Electricity'),
      makeChapter('phy-2', 3, '৩য় অধ্যায়', 'চল তড়িৎ', 'Current Electricity'),
      makeChapter('phy-2', 4, '৪র্থ অধ্যায়', 'তড়িৎ প্রবাহের চৌম্বক ক্রিয়া ও চুম্বকত্ব', 'Magnetic Effect of Current'),
      makeChapter('phy-2', 5, '৫ম অধ্যায়', 'তড়িৎচৌম্বক আবেশ ও পরিবর্তী প্রবাহ', 'Electromagnetic Induction & AC'),
      makeChapter('phy-2', 6, '৬ষ্ঠ অধ্যায়', 'জ্যামিতিক আলোকবিজ্ঞান', 'Geometrical Optics'),
      makeChapter('phy-2', 7, '৭ম অধ্যায়', 'ভৌত আলোকবিজ্ঞান', 'Physical Optics'),
      makeChapter('phy-2', 8, '৮ম অধ্যায়', 'আধুনিক পদার্থবিজ্ঞানের সূচনা', 'Modern Physics'),
      makeChapter('phy-2', 9, '৯ম অধ্যায়', 'পরমাণুর মডেল এবং নিউক্লিয়ার পদার্থবিজ্ঞান', 'Atomic Model & Nuclear Physics'),
      makeChapter('phy-2', 10, '১০ম অধ্যায়', 'সেমিকন্ডাক্টর ও ইলেকট্রনিক্স', 'Semiconductor and Electronics'),
      makeChapter('phy-2', 11, '১১শ অধ্যায়', 'জ্যোতির্বিজ্ঞান', 'Astronomy')
    ]
  },
  {
    id: 'math-1',
    shortNameBn: 'উচ্চতর গণিত ১ম',
    fullNameBn: 'উচ্চতর গণিত ১ম পত্র',
    paperLabelBn: '১ম পত্র · ক্যালকুলাস ও জ্যামিতি',
    groupBn: 'উচ্চতর গণিত',
    nameEn: 'Higher Math 1st Paper',
    iconKey: 'sigma-matrix',
    accentHex: '#7B1FA2',
    containerHex: '#F1E2F8',
    onContainerHex: '#420B5A',
    darkContainerHex: '#3B184B',
    darkOnContainerHex: '#E9C4FA',
    chapters: [
      makeChapter('math-1', 1, '১ম অধ্যায়', 'ম্যাট্রিক্স ও নির্ণায়ক', 'Matrices and Determinants'),
      makeChapter('math-1', 2, '২য় অধ্যায়', 'ভেক্টর', 'Vectors'),
      makeChapter('math-1', 3, '৩য় অধ্যায়', 'সরলরেখা', 'Straight Lines'),
      makeChapter('math-1', 4, '৪র্থ অধ্যায়', 'বৃত্ত', 'Circles'),
      makeChapter('math-1', 5, '৫ম অধ্যায়', 'বিন্যাস ও সমাবেশ', 'Permutations and Combinations'),
      makeChapter('math-1', 6, '৬ষ্ঠ অধ্যায়', 'ত্রিকোণমিতিক অনুপাত', 'Trigonometric Ratios'),
      makeChapter('math-1', 7, '৭ম অধ্যায়', 'সংযুক্ত কোণের ত্রিকোণমিতিক অনুপাত', 'Trigonometric Ratios of Associated Angles'),
      makeChapter('math-1', 8, '৮ম অধ্যায়', 'ফাংশন ও ফাংশনের লেখচিত্র', 'Functions and Graphs'),
      makeChapter('math-1', 9, '৯ম অধ্যায়', 'অন্তরীকরণ', 'Differentiation'),
      makeChapter('math-1', 10, '১০ম অধ্যায়', 'যোগজীকরণ', 'Integration')
    ]
  },
  {
    id: 'math-2',
    shortNameBn: 'উচ্চতর গণিত ২য়',
    fullNameBn: 'উচ্চতর গণিত ২য় পত্র',
    paperLabelBn: '২য় পত্র · বীজগণিত ও বলবিদ্যা',
    groupBn: 'উচ্চতর গণিত',
    nameEn: 'Higher Math 2nd Paper',
    iconKey: 'integral-curve',
    accentHex: '#D81B60',
    containerHex: '#FAE0EA',
    onContainerHex: '#5E0828',
    darkContainerHex: '#4C1329',
    darkOnContainerHex: '#FFBDD5',
    chapters: [
      makeChapter('math-2', 1, '১ম অধ্যায়', 'বাস্তব সংখ্যা ও অসমতা', 'Real Numbers and Inequalities'),
      makeChapter('math-2', 2, '২য় অধ্যায়', 'যোগাশ্রয়ী প্রোগ্রাম', 'Linear Programming'),
      makeChapter('math-2', 3, '৩য় অধ্যায়', 'জটিল সংখ্যা', 'Complex Numbers'),
      makeChapter('math-2', 4, '৪র্থ অধ্যায়', 'বহুপদী ও বহুপদী সমীকরণ', 'Polynomials and Equations'),
      makeChapter('math-2', 5, '৫ম অধ্যায়', 'দ্বিপদী বিস্তৃতি', 'Binomial Expansion'),
      makeChapter('math-2', 6, '৬ষ্ঠ অধ্যায়', 'কনিক', 'Conics'),
      makeChapter('math-2', 7, '৭ম অধ্যায়', 'বিপরীত ত্রিকোণমিতিক ফাংশন ও সমীকরণ', 'Inverse Trigonometric Functions'),
      makeChapter('math-2', 8, '৮ম অধ্যায়', 'স্থিতিবিদ্যা', 'Statics'),
      makeChapter('math-2', 9, '৯ম অধ্যায়', 'সমতলে বস্তুকণার গতি', 'Motion of Particles in a Plane'),
      makeChapter('math-2', 10, '১০ম অধ্যায়', 'বিস্তার পরিমাপ ও সম্ভাবনা', 'Measures of Dispersion & Probability')
    ]
  },
  {
    id: 'chem-1',
    shortNameBn: 'রসায়ন ১ম',
    fullNameBn: 'রসায়ন ১ম পত্র',
    paperLabelBn: '১ম পত্র · ভৌত ও অজৈব',
    groupBn: 'রসায়ন',
    nameEn: 'Chemistry 1st Paper',
    iconKey: 'flask-lab',
    accentHex: '#D64D00',
    containerHex: '#FCE8DB',
    onContainerHex: '#5C1E00',
    darkContainerHex: '#4A200A',
    darkOnContainerHex: '#FFCCAE',
    chapters: [
      makeChapter('chem-1', 1, '১ম অধ্যায়', 'ল্যাবরেটরির নিরাপদ ব্যবহার', 'Safe Use of Laboratory'),
      makeChapter('chem-1', 2, '২য় অধ্যায়', 'গুণগত রসায়ন', 'Qualitative Chemistry'),
      makeChapter('chem-1', 3, '৩য় অধ্যায়', 'মৌলের পর্যায়বৃত্ত ধর্ম ও রাসায়নিক বন্ধন', 'Periodic Properties & Chemical Bonding'),
      makeChapter('chem-1', 4, '৪র্থ অধ্যায়', 'রাসায়নিক পরিবর্তন', 'Chemical Changes'),
      makeChapter('chem-1', 5, '৫ম অধ্যায়', 'কর্মমুখী রসায়ন', 'Vocational Chemistry')
    ]
  },
  {
    id: 'chem-2',
    shortNameBn: 'রসায়ন ২য়',
    fullNameBn: 'রসায়ন ২য় পত্র',
    paperLabelBn: '২য় পত্র · জৈব ও পরিমাণগত',
    groupBn: 'রসায়ন',
    nameEn: 'Chemistry 2nd Paper',
    iconKey: 'benzene-ring',
    accentHex: '#D94A38',
    containerHex: '#FBE3DF',
    onContainerHex: '#611910',
    darkContainerHex: '#4D1B15',
    darkOnContainerHex: '#FFC6BE',
    chapters: [
      makeChapter('chem-2', 1, '১ম অধ্যায়', 'পরিবেশ রসায়ন', 'Environmental Chemistry'),
      makeChapter('chem-2', 2, '২য় অধ্যায়', 'জৈব রসায়ন', 'Organic Chemistry'),
      makeChapter('chem-2', 3, '৩য় অধ্যায়', 'পরিমাণগত রসায়ন', 'Quantitative Chemistry'),
      makeChapter('chem-2', 4, '৪র্থ অধ্যায়', 'তড়িৎ রসায়ন', 'Electrochemistry'),
      makeChapter('chem-2', 5, '৫ম অধ্যায়', 'অর্থনৈতিক রসায়ন', 'Economic Chemistry')
    ]
  },
  {
    id: 'english',
    shortNameBn: 'ইংরেজি',
    fullNameBn: 'ইংরেজি ১ম ও ২য় পত্র',
    paperLabelBn: 'English · 1st & 2nd Paper',
    groupBn: 'ইংরেজি',
    nameEn: 'English (1st & 2nd Paper)',
    iconKey: 'book-quill',
    accentHex: '#CA8A04',
    containerHex: '#FDF3CA',
    onContainerHex: '#4E3400',
    darkContainerHex: '#423108',
    darkOnContainerHex: '#FEF08A',
    chapters: [
      makeChapter('english', 1, '১ম অধ্যায়', 'Reading & Seen Passages (1st Paper)', 'Seen Passages & Comprehension'),
      makeChapter('english', 2, '২য় অধ্যায়', 'Poems, Flowchart & Summary', 'Poems, Flowchart & Summary'),
      makeChapter('english', 3, '৩য় অধ্যায়', 'Cloze Test (With & Without Clues) + Rearrange', 'Cloze Test & Rearranging'),
      makeChapter('english', 4, '৪র্থ অধ্যায়', 'Preposition, Special Uses & Completing Sentences', 'Grammar Part A'),
      makeChapter('english', 5, '৫ম অধ্যায়', 'Right Form of Verbs & Narration', 'Verbs & Speech'),
      makeChapter('english', 6, '৬ষ্ঠ অধ্যায়', 'Modifiers, Connectors & Pronoun Reference', 'Modifiers & Connectors'),
      makeChapter('english', 7, '৭ম অধ্যায়', 'Synonym-Antonym & Punctuation', 'Vocabulary & Punctuation'),
      makeChapter('english', 8, '৮ম অধ্যায়', 'Paragraph, Graph/Chart & Story Writing', 'Composition Part A'),
      makeChapter('english', 9, '৯ম অধ্যায়', 'Formal Letter, Email & Report Writing', 'Composition Part B')
    ]
  }
];

export const SUBJECT_MAP: Record<SubjectId, SubjectDefinition> = HSC_SUBJECTS.reduce(
  (acc, sub) => {
    acc[sub.id] = sub;
    return acc;
  },
  {} as Record<SubjectId, SubjectDefinition>
);

export function getSubjectById(id: SubjectId): SubjectDefinition {
  return SUBJECT_MAP[id] || HSC_SUBJECTS[0];
}
