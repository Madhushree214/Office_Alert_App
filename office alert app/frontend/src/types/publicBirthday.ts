export interface PublicBirthday {
  id: string;
  title: string;
  month: number;
  day: number;
}

export type PublicBirthdayData = Omit<PublicBirthday, 'id'>;
