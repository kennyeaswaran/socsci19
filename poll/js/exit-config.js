// The attendance form students open after sending an exit ticket. It accepts
// only signed-in UCI accounts, so its address can be public.
export const ATTENDANCE_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSftw7ih8YTQcaBqzqSWoQdGd6NWYtQmEA5bcLNKiJHvlRutLw/viewform';
// The code box's field, from the form's pre-filled link ("entry.123456789").
// Empty: students type their code into the form themselves.
export const CODE_FIELD = 'entry.303055417';

export const formLink = (code) => (CODE_FIELD
  ? `${ATTENDANCE_FORM}?usp=pp_url&${CODE_FIELD}=${encodeURIComponent(code)}`
  : ATTENDANCE_FORM);
