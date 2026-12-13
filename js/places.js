// Country and city pickers for the register and account pages, the same
// lists and rules as the app: the country is picked, then the city from
// that country's list (GeoNames, places of 15,000 people or more, biggest
// first). A smaller town can be typed after choosing "My town isn't listed".
window.TSPlaces = (function () {
  'use strict';

  var OTHER = '__other';
  var countriesLoad = null;
  var citiesLoad = null;

  function getJson(url) {
    return fetch(url, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Could not load ' + url);
      return r.json();
    });
  }

  function countries() { return countriesLoad || (countriesLoad = getJson('data/countries.json')); }
  function cities() { return citiesLoad || (citiesLoad = getJson('data/cities.json')); }

  function option(value, text, selected) {
    var o = document.createElement('option');
    o.value = value;
    o.textContent = text;
    if (selected) o.selected = true;
    return o;
  }

  // Fills the form's country and city selects. `initial` is {country, city}
  // as stored (English country name, city name).
  function setup(form, initial) {
    initial = initial || {};
    var countrySel = form.elements.country;
    var citySel = form.elements.city;
    var otherWrap = form.querySelector('[data-city-other]');
    var otherInput = form.elements.city_other;

    function showOther(on) {
      otherWrap.hidden = !on;
      otherInput.required = on;
      if (on) otherInput.focus();
    }

    function fillCities(code, selected) {
      citySel.innerHTML = '';
      showOther(false);
      if (!code) {
        citySel.appendChild(option('', 'Choose your country first'));
        citySel.disabled = true;
        return Promise.resolve();
      }
      citySel.disabled = true;
      citySel.appendChild(option('', 'Loading…'));
      return cities().then(function (all) {
        var list = all[code] || [];
        citySel.innerHTML = '';
        citySel.appendChild(option('', 'Choose your city or town'));
        var found = false;
        list.forEach(function (name) {
          var pick = selected && name.toLowerCase() === selected.toLowerCase();
          if (pick) found = true;
          citySel.appendChild(option(name, name, pick));
        });
        citySel.appendChild(option(OTHER, "My town isn't listed"));
        citySel.disabled = false;
        if (selected && !found) {
          citySel.value = OTHER;
          otherInput.value = selected;
          otherWrap.hidden = false;
          otherInput.required = true;
        }
      });
    }

    citySel.addEventListener('change', function () { showOther(citySel.value === OTHER); });

    return countries().then(function (list) {
      countrySel.innerHTML = '';
      countrySel.appendChild(option('', 'Choose your country'));
      var chosen = (initial.country || '').toLowerCase();
      var chosenCode = '';
      list.forEach(function (c) {
        var pick = c.name.toLowerCase() === chosen;
        if (pick) chosenCode = c.code;
        var o = option(c.code, c.name, pick);
        o.setAttribute('data-name', c.name);
        countrySel.appendChild(o);
      });
      countrySel.addEventListener('change', function () { fillCities(countrySel.value, ''); });
      return fillCities(chosenCode, initial.city || '');
    });
  }

  // The stored values: the country's English name and the city's name.
  function values(form) {
    var countrySel = form.elements.country;
    var picked = countrySel.options[countrySel.selectedIndex];
    var city = form.elements.city.value === OTHER
      ? String(form.elements.city_other.value || '').trim()
      : form.elements.city.value;
    return {
      country: picked && picked.value ? picked.getAttribute('data-name') : '',
      city: city
    };
  }

  // The same rules as the app's contactDetailsProblem.
  function problem(phone, country, city, address) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return 'Enter your phone number.';
    if (digits.length < 9 || digits.length > 15) return 'Enter a full phone number, for example 082 123 4567.';
    if (!country) return 'Choose your country.';
    if (!city) return 'Choose your city or town.';
    if (String(address || '').trim().length < 5) return 'Enter your street address: number, street and suburb.';
    return null;
  }

  return { setup: setup, values: values, problem: problem };
})();
