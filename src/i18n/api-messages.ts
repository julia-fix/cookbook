import type { AppLocale } from "./routing";

type ApiMessageKey =
  | "missingRequiredFields"
  | "internalServerError"
  | "emailOrUsernameTaken"
  | "unauthenticated"
  | "profileNotFound"
  | "invalidProfilePayload"
  | "authPasswordTooShort"
  | "authInvalidCredentials"
  | "authAccountNotActive"
  | "mediaUnsupportedType"
  | "mediaInvalidImagePayload"
  | "mediaProcessingFailed"
  | "mediaStorageFailed"
  | "mediaRecipeNotFound"
  | "mediaForbidden"
  | "mediaNotFound"
  | "mediaReadFailed"
  | "invalidMediaVariant"
  | "invalidProfileMediaPayload"
  | "profileMediaNotFound";

const apiMessages: Record<AppLocale, Record<ApiMessageKey, string>> = {
  en: {
    missingRequiredFields: "Missing required fields.",
    internalServerError: "Internal server error.",
    emailOrUsernameTaken: "Email or username is already in use.",
    unauthenticated: "Unauthenticated.",
    profileNotFound: "Profile not found.",
    invalidProfilePayload: "Invalid profile payload.",
    authPasswordTooShort: "Password must be at least 8 characters.",
    authInvalidCredentials: "Invalid email or password.",
    authAccountNotActive: "Account is not active.",
    mediaUnsupportedType: "Unsupported media type.",
    mediaInvalidImagePayload: "Invalid image payload.",
    mediaProcessingFailed: "Failed to process image.",
    mediaStorageFailed: "Failed to store media.",
    mediaRecipeNotFound: "Recipe not found.",
    mediaForbidden: "Forbidden.",
    mediaNotFound: "Media not found.",
    mediaReadFailed: "Failed to read media.",
    invalidMediaVariant: "Invalid media variant.",
    invalidProfileMediaPayload: "Invalid profile media payload.",
    profileMediaNotFound: "Profile media not found.",
  },
  ru: {
    missingRequiredFields: "Не заполнены обязательные поля.",
    internalServerError: "Внутренняя ошибка сервера.",
    emailOrUsernameTaken: "Email или имя пользователя уже занято.",
    unauthenticated: "Требуется авторизация.",
    profileNotFound: "Профиль не найден.",
    invalidProfilePayload: "Некорректные данные профиля.",
    authPasswordTooShort: "Пароль должен содержать минимум 8 символов.",
    authInvalidCredentials: "Неверный email или пароль.",
    authAccountNotActive: "Аккаунт не активен.",
    mediaUnsupportedType: "Неподдерживаемый тип медиа.",
    mediaInvalidImagePayload: "Некорректные данные изображения.",
    mediaProcessingFailed: "Не удалось обработать изображение.",
    mediaStorageFailed: "Не удалось сохранить медиа.",
    mediaRecipeNotFound: "Рецепт не найден.",
    mediaForbidden: "Доступ запрещен.",
    mediaNotFound: "Медиа не найдено.",
    mediaReadFailed: "Не удалось прочитать медиа.",
    invalidMediaVariant: "Некорректный вариант медиа.",
    invalidProfileMediaPayload: "Некорректные данные медиа профиля.",
    profileMediaNotFound: "Медиа профиля не найдено.",
  },
};

const authErrorByMessage: Record<string, ApiMessageKey> = {
  "Password must be at least 8 characters.": "authPasswordTooShort",
  "Invalid email or password.": "authInvalidCredentials",
  "Account is not active.": "authAccountNotActive",
};

function parseLocaleFromHeader(localeHeader: string | null): AppLocale {
  return localeHeader === "ru" ? "ru" : "en";
}

export function getApiMessage(request: Request, key: ApiMessageKey): string {
  const locale = parseLocaleFromHeader(request.headers.get("x-locale"));
  return apiMessages[locale][key];
}

export function getLocalizedAuthError(request: Request, message: string): string {
  const key = authErrorByMessage[message];
  if (!key) {
    return message;
  }

  return getApiMessage(request, key);
}
