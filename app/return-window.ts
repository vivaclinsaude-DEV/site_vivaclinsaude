const shiftDate = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const returnWindow = (consultationDate: string) => ({
  firstDate: shiftDate(consultationDate, 1),
  lastDate: shiftDate(consultationDate, 30),
});

export const isInReturnWindow = (consultationDate: string, bookingDate: string) => {
  const { firstDate, lastDate } = returnWindow(consultationDate);
  return firstDate <= bookingDate && bookingDate <= lastDate;
};
