import { startTransition, type FormEvent } from "react";

/**
 * Submits a form through a handler instead of the form's own action.
 *
 * React clears uncontrolled fields as soon as a form action returns, even when the server
 * answered with a validation error. Routing the submit through a handler keeps what the
 * member typed, so a single mistake never means retyping a whole form.
 */
export function handOff(dispatch: (payload: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = new FormData(event.currentTarget);
    startTransition(() => dispatch(payload));
  };
}
