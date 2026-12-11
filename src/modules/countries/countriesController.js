const Country = require("../../models/Country");

const getCountries = async (req, res) => {
  const countries = await Country.find({}, "country").sort({ country: 1 });
  res.json(countries.map((c) => c.country));
};

const getCities = async (req, res) => {
  const found = await Country.findOne({ country: String(req.query.country) });
  const cities = found ? found.cities : [];
  res.json(cities.sort((a, b) => a.localeCompare(b)));
};

module.exports = { getCountries, getCities };
