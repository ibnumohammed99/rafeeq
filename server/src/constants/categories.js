const CATEGORIES = Object.freeze({
  SALAH: "salah",
  QURAN: "quran",
  DHIKR: "dhikr",
  DUA: "dua",
  FASTING: "fasting",
  SADAQAH: "sadaqah",
  ISLAMIC_KNOWLEDGE: "islamic_knowledge",
  CHARACTER: "character",
  FAMILY_COMMUNITY: "family_community",
  SELF_DEVELOPMENT: "self_development",
});

const CATEGORY_VALUES = Object.freeze(Object.values(CATEGORIES));

module.exports = {
  CATEGORIES,
  CATEGORY_VALUES,
};
