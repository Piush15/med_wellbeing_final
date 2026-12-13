import { DemoCounsellor, SupportSpecialisation } from '../types';

const specialisations: SupportSpecialisation[] = [
  'Academic Counselling',
  'Medical Assistance',
  'Mental Health and Wellbeing',
  'Career Counselling',
  'Financial Assistance',
  'Personal Counselling',
];

function makeSlots(): DemoCounsellor['availableSlots'] {
  const slots: DemoCounsellor['availableSlots'] = [];
  const today = new Date();
  let weekdayCount = 0;
  for (let offset = 1; weekdayCount < 5 && offset <= 10; offset += 1) {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    if (date.getDay() === 0 || date.getDay() === 6) continue;
    const dateString = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    slots.push({ date: dateString, time: '10:00 AM' }, { date: dateString, time: '2:30 PM' });
    weekdayCount += 1;
  }
  return slots;
}

const names = [
  ['Dr. Asha Rao', 'Dr. Kabir Shah'],
  ['Dr. Mira Iyer', 'Dr. Dev Patel'],
  ['Dr. Leena Das', 'Dr. Rohan Mehta'],
  ['Ms. Tara Menon', 'Mr. Neil Kapoor'],
  ['Ms. Nisha Kulkarni', 'Mr. Arjun Bose'],
  ['Ms. Sana Thomas', 'Dr. Vivek Joshi'],
];

const descriptions = [
  'Supports study planning, learning strategies, and academic goal setting in a confidential demo service.',
  'Helps students understand campus health resources and plan non-emergency medical support.',
  'Offers supportive conversations, wellbeing resources, and guidance on next steps.',
  'Helps explore career interests, internships, and practical job search planning.',
  'Provides guidance on scholarships, budgeting resources, and student assistance options.',
  'Offers a supportive space to discuss personal challenges and identify suitable campus resources.',
];

export const DEMO_COUNSELLORS: DemoCounsellor[] = specialisations.flatMap((specialisation, index) =>
  names[index].map((name, counsellorIndex) => ({
    id: `DEMO-C${String(index * 2 + counsellorIndex + 1).padStart(3, '0')}`,
    name,
    specialisation,
    description: descriptions[index],
    availabilityStatus: counsellorIndex === 0 ? 'Available' as const : 'Limited availability' as const,
    availableSlots: makeSlots().slice(counsellorIndex, counsellorIndex === 0 ? 8 : 6),
  }))
);

export function findCounsellor(counsellorId: string): DemoCounsellor | undefined {
  return DEMO_COUNSELLORS.find((counsellor) => counsellor.id === counsellorId);
}
