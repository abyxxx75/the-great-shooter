export function createFilmSwitch(label, className, thumbFace) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `film-switch ${className}`;
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-label', label);
  button.innerHTML = `<span class="film-switch__well" aria-hidden="true">
    <svg class="film-switch__power" viewBox="0 0 24 24" fill="none"><path d="M12 3v8M7 5a9 9 0 1 0 10 0"/></svg>
    <span class="film-switch__thumb">${thumbFace}</span>
  </span>`;
  return button;
}
