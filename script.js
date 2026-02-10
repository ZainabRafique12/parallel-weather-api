// WEATHER APP WITH PARALLEL API CALLS
// APIs: WeatherAPI.com + OpenWeatherMap

// API Keys
const WEATHER_API_KEY = 'ca6efb4e5dd34da2b3163407260402'; // WeatherAPI.com
const OPENWEATHER_API_KEY = 'bd5e378503939ddaee76f12ad7a97608'; // OpenWeatherMap (Updated key)

// DOM Elements
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locationBtn = document.getElementById('locationBtn');
const loading = document.getElementById('loading');
const errorMsg = document.getElementById('errorMsg');

// Weather Display Elements
const cityName = document.getElementById('cityName');
const dateTime = document.getElementById('dateTime');
const temperature = document.getElementById('temperature');
const weatherIcon = document.getElementById('weatherIcon');
const weatherDesc = document.getElementById('weatherDesc');
const feelsLike = document.getElementById('feelsLike');

// Details Elements
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('windSpeed');
const visibility = document.getElementById('visibility');
const pressure = document.getElementById('pressure');

// AQI Elements
const aqiSection = document.getElementById('aqiSection');
const aqiValue = document.getElementById('aqiValue');
const aqiLabel = document.getElementById('aqiLabel');

// Forecast Container
const forecastContainer = document.getElementById('forecastContainer');

// Default City
let currentCity = 'Abbottabad';

// EVENT LISTENERS

searchBtn.addEventListener('click', () => {
    const city = cityInput.value.trim();
    if (city) {
        currentCity = city;
        getWeatherData(city);
        cityInput.value = '';
    }
});

cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchBtn.click();
    }
});

locationBtn.addEventListener('click', () => {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                getWeatherByCoords(lat, lon);
            },
            () => {
                showError('Unable to get your location');
            }
        );
    } else {
        showError('Geolocation not supported');
    }
});

// MAIN FUNCTION - PARALLEL API CALLS

async function getWeatherData(city) {
    showLoading(true);
    hideError();

    try {
        // TRULY PARALLEL API CALLS with Promise.allSettled
        // This allows one API to fail without breaking the other
        const results = await Promise.allSettled([
            fetchWeatherAPI(city),
            fetchOpenWeatherAQI(city)
        ]);

        // Extract successful results
        const weatherData = results[0].status === 'fulfilled' ? results[0].value : null;
        const aqiData = results[1].status === 'fulfilled' ? results[1].value : null;

        if (!weatherData) {
            throw new Error('Weather data not available');
        }

        // Update UI with fetched data
        updateUI(weatherData, aqiData);
        showLoading(false);

    } catch (error) {
        console.error('Error:', error);
        showError('City not found. Please try again.');
        showLoading(false);
    }
}

async function getWeatherByCoords(lat, lon) {
    showLoading(true);
    hideError();

    try {
        // TRULY PARALLEL API CALLS with Promise.allSettled
        const results = await Promise.allSettled([
            fetchWeatherAPIByCoords(lat, lon),
            fetchOpenWeatherAQIByCoords(lat, lon)
        ]);

        const weatherData = results[0].status === 'fulfilled' ? results[0].value : null;
        const aqiData = results[1].status === 'fulfilled' ? results[1].value : null;

        if (!weatherData) {
            throw new Error('Weather data not available');
        }

        updateUI(weatherData, aqiData);
        showLoading(false);

    } catch (error) {
        console.error('Error:', error);
        showError('Unable to fetch weather data');
        showLoading(false);
    }
}

// API 1: WEATHERAPI.COM (Weather + Forecast)

async function fetchWeatherAPI(city) {
    const url = `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${city}&days=3&aqi=no`;
    const response = await fetch(url);
    
    if (!response.ok) throw new Error('City not found');
    
    return await response.json();
}

async function fetchWeatherAPIByCoords(lat, lon) {
    const url = `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${lat},${lon}&days=3&aqi=no`;
    const response = await fetch(url);
    
    if (!response.ok) throw new Error('Location not found');
    
    return await response.json();
}

// API 2: OPENWEATHERMAP (Air Quality Index)

async function fetchOpenWeatherAQI(city) {
    // First get coordinates from city name
    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${city}&limit=1&appid=${OPENWEATHER_API_KEY}`;
    const geoResponse = await fetch(geoUrl);
    const geoData = await geoResponse.json();
    
    if (geoData.length === 0) throw new Error('City not found');
    
    const { lat, lon } = geoData[0];
    return await fetchOpenWeatherAQIByCoords(lat, lon);
}

async function fetchOpenWeatherAQIByCoords(lat, lon) {
    const aqiUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}`;
    const aqiResponse = await fetch(aqiUrl);
    
    if (!aqiResponse.ok) throw new Error('AQI data not available');
    
    return await aqiResponse.json();
}

// UPDATE UI WITH DATA

function updateUI(weatherData, aqiData) {
    // Update location and time
    cityName.textContent = weatherData.location.name + ', ' + weatherData.location.country;
    dateTime.textContent = formatDateTime(weatherData.location.localtime);

    // Update temperature and weather
    temperature.textContent = Math.round(weatherData.current.temp_c);
    weatherIcon.src = 'https:' + weatherData.current.condition.icon;
    weatherDesc.textContent = weatherData.current.condition.text;
    feelsLike.textContent = `Feels like ${Math.round(weatherData.current.feelslike_c)}°`;

    // Update weather details
    humidity.textContent = weatherData.current.humidity + '%';
    windSpeed.textContent = weatherData.current.wind_kph + ' km/h';
    visibility.textContent = weatherData.current.vis_km + ' km';
    pressure.textContent = weatherData.current.pressure_mb + ' mb';

    // Update AQI (only if data is available)
    if (aqiData && aqiData.list && aqiData.list.length > 0) {
        updateAQI(aqiData.list[0].main.aqi);
        aqiSection.style.display = 'block';
    } else {
        // Hide AQI section if data not available
        aqiSection.style.display = 'none';
    }

    // Update 3-day forecast
    updateForecast(weatherData.forecast.forecastday);

    // Change background based on weather
    changeBackground(weatherData.current.condition.text);
}

// UPDATE AQI (Air Quality Index)

function updateAQI(aqiIndex) {
    const aqiCategories = [
        { max: 1, label: 'Good', class: 'aqi-good' },
        { max: 2, label: 'Fair', class: 'aqi-moderate' },
        { max: 3, label: 'Moderate', class: 'aqi-unhealthy-sensitive' },
        { max: 4, label: 'Poor', class: 'aqi-unhealthy' },
        { max: 5, label: 'Very Poor', class: 'aqi-hazardous' }
    ];

    const category = aqiCategories.find(cat => aqiIndex <= cat.max) || aqiCategories[4];
    
    aqiValue.textContent = aqiIndex;
    aqiLabel.textContent = category.label;
    aqiLabel.className = 'aqi-label ' + category.class;
}

// UPDATE 3-DAY FORECAST

function updateForecast(forecastDays) {
    forecastContainer.innerHTML = '';

    forecastDays.forEach((day, index) => {
        const date = new Date(day.date);
        const dayName = index === 0 ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' });

        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="forecast-day">${dayName}</div>
            <img src="https:${day.day.condition.icon}" alt="weather" class="forecast-icon">
            <div class="forecast-temp">${Math.round(day.day.avgtemp_c)}°</div>
            <div class="forecast-desc">${day.day.condition.text}</div>
        `;
        forecastContainer.appendChild(card);
    });
}

// CHANGE BACKGROUND BASED ON WEATHER

function changeBackground(condition) {
    const body = document.body;
    body.className = ''; // Remove all classes

    const weather = condition.toLowerCase();

    if (weather.includes('clear') || weather.includes('sunny')) {
        body.classList.add('clear');
    } else if (weather.includes('cloud') || weather.includes('overcast')) {
        body.classList.add('clouds');
    } else if (weather.includes('rain') || weather.includes('drizzle')) {
        body.classList.add('rain');
    } else if (weather.includes('snow') || weather.includes('ice')) {
        body.classList.add('snow');
    } else if (weather.includes('thunder') || weather.includes('storm')) {
        body.classList.add('thunderstorm');
    } else if (weather.includes('mist') || weather.includes('fog') || weather.includes('haze')) {
        body.classList.add('mist');
    }
}

// UTILITY FUNCTIONS

function formatDateTime(dateTimeStr) {
    const date = new Date(dateTimeStr);
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    return date.toLocaleDateString('en-US', options);
}

function showLoading(show) {
    loading.classList.toggle('active', show);
}

function showError(message) {
    errorMsg.style.display = 'flex';
    errorMsg.querySelector('span').textContent = message;
}

function hideError() {
    errorMsg.style.display = 'none';
}

// INITIALIZE APP

window.addEventListener('load', () => {
    getWeatherData(currentCity);
});