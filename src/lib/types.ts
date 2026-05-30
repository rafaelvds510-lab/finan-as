export interface Person {
  id: string;
  name: string;
}

export interface Bill {
  id: string;
  name: string;
  amount: number;
  date: string; // ISO date string
  personIds: string[];
}
