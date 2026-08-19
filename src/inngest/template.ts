import Handlebars from "handlebars";

let helpersRegistered = false;

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === "";

const registerHelpers = () => {
  if (helpersRegistered) {
    return;
  }

  Handlebars.registerHelper("json", (value: unknown) => {
    if (isBlank(value)) {
      return new Handlebars.SafeString("null");
    }

    try {
      return new Handlebars.SafeString(JSON.stringify(value, null, 2));
    } catch {
      return new Handlebars.SafeString("null");
    }
  });

  Handlebars.registerHelper(
    "fallback",
    (value: unknown, fallback: unknown) => {
      if (isBlank(value)) {
        return fallback ?? "";
      }

      return value;
    },
  );

  helpersRegistered = true;
};

export const interpolateTemplate = (
  template: string | null | undefined,
  context: unknown,
  fallback = "",
): string => {
  registerHelpers();

  if (template == null || template.trim() === "") {
    return fallback;
  }

  try {
    const compiled = Handlebars.compile(template, {
      noEscape: true,
      strict: false,
    });
    const result = compiled(context ?? {});

    return result === "" ? fallback : result;
  } catch {
    return fallback;
  }
};
