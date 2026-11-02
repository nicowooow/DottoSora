export const saveLocalStorage = (
  name: string,
  content: any | Record<string, any>,
): void => {
  localStorage.setItem(name, content);
};

export const readLocalStorage = (name: string): any | Record<string, any> => {
  return localStorage.getItem(name);
};
