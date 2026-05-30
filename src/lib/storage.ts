import { Person, Bill } from "./types";

const PEOPLE_KEY = "shared-bills-people";
const BILLS_KEY = "shared-bills-bills";

export function loadPeople(): Person[] {
  try {
    return JSON.parse(localStorage.getItem(PEOPLE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function savePeople(people: Person[]) {
  localStorage.setItem(PEOPLE_KEY, JSON.stringify(people));
}

export function loadBills(): Bill[] {
  try {
    return JSON.parse(localStorage.getItem(BILLS_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveBills(bills: Bill[]) {
  localStorage.setItem(BILLS_KEY, JSON.stringify(bills));
}
