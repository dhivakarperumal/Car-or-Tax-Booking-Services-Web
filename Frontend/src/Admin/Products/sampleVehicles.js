const sampleRows = [
  ["Swift Dzire", "Maruti Suzuki", "Dzire", "ZXI Plus", "TN01AB1001", 2024, "Sedan", "Petrol", "Manual", 5, 4, "White", "1197 cc", "22 km/l", "FWD", [250, 1800, 11000, 35000, 3000, 12, 200, 300, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Central", "Chennai Airport", ["AC", "Bluetooth", "Airbags", "ABS", "Power Steering"], "Comfortable and economical sedan, ideal for city rides and family trips.", "Active", true, true],
  ["Hyundai Creta", "Hyundai", "Creta", "SX Diesel AT", "TN01AB1002", 2025, "SUV", "Diesel", "Automatic", 5, 5, "Black", "1493 cc", "18 km/l", "FWD", [450, 3500, 22000, 75000, 5000, 15, 200, 400, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Central", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Parking Sensors", "Bluetooth", "Airbags"], "Premium SUV with comfortable interiors and advanced driving features.", "Active", true, true],
  ["Toyota Fortuner", "Toyota", "Fortuner", "4x2 AT", "TN01AB1003", 2024, "Luxury SUV", "Diesel", "Automatic", 7, 5, "White", "2755 cc", "14 km/l", "RWD", [900, 7500, 48000, 180000, 15000, 20, 200, 700, 5, 5], "Booked", "Chennai, Tamil Nadu", "Chennai Airport", "Chennai Central", ["AC", "GPS", "Rear Camera", "Cruise Control", "Airbags", "Bluetooth"], "Powerful luxury SUV suitable for premium family travel.", "Active", true, true],
  ["Tata Nexon", "Tata", "Nexon", "Fearless Plus", "TN01AB1004", 2025, "SUV", "Petrol", "Automatic", 5, 5, "Blue", "1199 cc", "17 km/l", "FWD", [350, 2500, 16000, 55000, 4000, 12, 200, 300, 5, 5], "Available", "Chennai, Tamil Nadu", "T Nagar", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Parking Sensors", "Bluetooth", "Airbags"], "Modern compact SUV with stylish design and comfortable cabin.", "Active", false, true],
  ["Maruti Baleno", "Maruti Suzuki", "Baleno", "Alpha", "TN01AB1005", 2024, "Hatchback", "Petrol", "Manual", 5, 5, "Red", "1197 cc", "22 km/l", "FWD", [200, 1600, 10000, 30000, 3000, 10, 200, 250, 5, 5], "Available", "Chennai, Tamil Nadu", "Velachery", "Chennai Central", ["AC", "Bluetooth", "Airbags", "ABS", "Power Steering"], "Stylish and fuel-efficient hatchback for everyday city travel.", "Active", false, true],
  ["Toyota Innova Crysta", "Toyota", "Innova Crysta", "GX", "TN01AB1006", 2024, "MUV", "Diesel", "Manual", 7, 5, "Silver", "2393 cc", "15 km/l", "RWD", [600, 4500, 29000, 95000, 8000, 18, 200, 500, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Central", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Cruise Control", "Airbags", "Bluetooth"], "Spacious family MUV, perfect for long journeys and group travel.", "Active", true, true],
  ["Mahindra Thar", "Mahindra", "Thar", "LX Diesel AT", "TN01AB1007", 2025, "Off-road SUV", "Diesel", "Automatic", 4, 3, "Black", "2184 cc", "15 km/l", "4WD", [700, 5500, 35000, 120000, 10000, 20, 200, 500, 5, 5], "Booked", "Chennai, Tamil Nadu", "OMR", "Chennai Airport", ["AC", "4WD", "GPS", "Rear Camera", "Bluetooth"], "Adventure-ready off-road SUV with a bold and rugged appearance.", "Active", true, false],
  ["Mahindra XUV700", "Mahindra", "XUV700", "AX7", "TN01AB1008", 2025, "SUV", "Petrol", "Automatic", 7, 5, "White", "1999 cc", "13 km/l", "FWD", [600, 4500, 29000, 95000, 8000, 18, 200, 500, 5, 5], "Available", "Chennai, Tamil Nadu", "Anna Nagar", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Cruise Control", "Airbags"], "Feature-rich seven-seater SUV for premium family journeys.", "Active", true, true],
  ["Kia Seltos", "Kia", "Seltos", "HTX", "TN01AB1009", 2024, "SUV", "Petrol", "Automatic", 5, 5, "Grey", "1497 cc", "17 km/l", "FWD", [400, 3200, 20000, 68000, 5000, 15, 200, 350, 5, 5], "Available", "Chennai, Tamil Nadu", "T Nagar", "Chennai Central", ["AC", "GPS", "Rear Camera", "Parking Sensors", "Bluetooth"], "Stylish SUV with a premium cabin and modern technology.", "Active", false, true],
  ["Honda City", "Honda", "City", "ZX CVT", "TN01AB1010", 2024, "Sedan", "Petrol", "Automatic", 5, 4, "White", "1498 cc", "18 km/l", "FWD", [350, 2800, 18000, 60000, 4000, 12, 200, 300, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Central", "Chennai Airport", ["AC", "Sunroof", "Bluetooth", "Cruise Control", "Airbags"], "Elegant sedan offering comfortable seating and smooth performance.", "Active", false, true],
  ["Hyundai Venue", "Hyundai", "Venue", "SX", "TN01AB1011", 2025, "Compact SUV", "Petrol", "Manual", 5, 5, "Blue", "1197 cc", "18 km/l", "FWD", [300, 2300, 15000, 48000, 4000, 12, 200, 300, 5, 5], "Available", "Chennai, Tamil Nadu", "Velachery", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Bluetooth", "Airbags"], "Compact SUV with practical features for city and highway journeys.", "Active", false, false],
  ["Maruti Ertiga", "Maruti Suzuki", "Ertiga", "VXI", "TN01AB1012", 2024, "MUV", "Petrol", "Manual", 7, 5, "Silver", "1462 cc", "20 km/l", "FWD", [350, 2700, 17000, 55000, 5000, 12, 200, 350, 5, 5], "Maintenance", "Chennai, Tamil Nadu", "Anna Nagar", "Chennai Central", ["AC", "Bluetooth", "Airbags", "ABS", "GPS"], "Practical seven-seater family vehicle for group travel.", "Active", false, true],
  ["Tata Punch", "Tata", "Punch", "Creative", "TN01AB1013", 2025, "SUV", "Petrol", "Manual", 5, 5, "Yellow", "1199 cc", "18 km/l", "FWD", [250, 2000, 13000, 42000, 3000, 10, 200, 250, 5, 5], "Available", "Chennai, Tamil Nadu", "T Nagar", "Chennai Central", ["AC", "GPS", "Rear Camera", "Bluetooth", "Airbags"], "Compact SUV with a bold design and comfortable interior.", "Active", false, true],
  ["MG Hector", "MG", "Hector", "Sharp Pro", "TN01AB1014", 2024, "SUV", "Diesel", "Automatic", 5, 5, "Black", "1956 cc", "15 km/l", "FWD", [500, 4000, 26000, 85000, 7000, 15, 200, 400, 5, 5], "Available", "Chennai, Tamil Nadu", "OMR", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Sunroof", "Bluetooth", "Airbags"], "Premium SUV with a spacious cabin and modern technology.", "Active", true, false],
  ["BMW 3 Series", "BMW", "320d", "Luxury Line", "TN01AB1015", 2024, "Luxury Sedan", "Diesel", "Automatic", 5, 4, "Black", "1995 cc", "19 km/l", "RWD", [1200, 9000, 58000, 220000, 20000, 25, 200, 1000, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Airport", "T Nagar", ["AC", "Leather Seats", "Sunroof", "GPS", "Cruise Control", "Parking Sensors"], "Luxury sports sedan offering a refined and premium driving experience.", "Active", true, true],
  ["Mercedes C-Class", "Mercedes-Benz", "C-Class", "C200", "TN01AB1016", 2025, "Luxury Sedan", "Petrol", "Automatic", 5, 4, "White", "1496 cc", "16 km/l", "RWD", [1300, 10000, 65000, 250000, 25000, 30, 200, 1200, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Airport", "Chennai Central", ["AC", "Leather Seats", "Sunroof", "GPS", "Cruise Control", "Parking Sensors"], "Elegant luxury sedan with advanced comfort and premium styling.", "Active", true, true],
  ["Audi A4", "Audi", "A4", "Premium Plus", "TN01AB1017", 2024, "Luxury Sedan", "Petrol", "Automatic", 5, 4, "Grey", "1984 cc", "17 km/l", "FWD", [1000, 8000, 52000, 200000, 20000, 25, 200, 1000, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Airport", "Anna Nagar", ["AC", "Leather Seats", "GPS", "Sunroof", "Cruise Control"], "Premium German sedan with refined comfort and sophisticated styling.", "Active", true, false],
  ["Kia Carens", "Kia", "Carens", "Luxury Plus", "TN01AB1018", 2025, "MUV", "Diesel", "Automatic", 7, 5, "White", "1493 cc", "16 km/l", "FWD", [500, 3800, 24000, 80000, 7000, 15, 200, 400, 5, 5], "Available", "Chennai, Tamil Nadu", "Velachery", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Cruise Control", "Airbags", "Bluetooth"], "Comfortable seven-seater MUV for family trips and group travel.", "Active", false, true],
  ["Maruti Wagon R", "Maruti Suzuki", "Wagon R", "ZXI", "TN01AB1019", 2024, "Hatchback", "Petrol", "Manual", 5, 5, "Blue", "1197 cc", "24 km/l", "FWD", [180, 1400, 9000, 27000, 2500, 10, 200, 200, 5, 5], "Available", "Chennai, Tamil Nadu", "T Nagar", "Chennai Central", ["AC", "Bluetooth", "Airbags", "ABS", "Power Steering"], "Affordable and practical hatchback for daily city travel.", "Active", false, false],
  ["Hyundai i20", "Hyundai", "i20", "Asta", "TN01AB1020", 2025, "Hatchback", "Petrol", "Automatic", 5, 5, "Red", "1197 cc", "20 km/l", "FWD", [280, 2200, 14000, 45000, 3500, 12, 200, 300, 5, 5], "Available", "Chennai, Tamil Nadu", "Anna Nagar", "Chennai Airport", ["AC", "Bluetooth", "Sunroof", "GPS", "Airbags"], "Premium hatchback with stylish interiors and modern features.", "Active", false, true],
  ["Tata Harrier", "Tata", "Harrier", "Fearless Plus", "TN01AB1021", 2025, "SUV", "Diesel", "Automatic", 5, 5, "Black", "1956 cc", "16 km/l", "FWD", [650, 4800, 31000, 105000, 8000, 18, 200, 500, 5, 5], "Available", "Chennai, Tamil Nadu", "OMR", "Chennai Airport", ["AC", "GPS", "360 Camera", "Parking Sensors", "Airbags"], "Premium SUV with strong road presence and advanced safety features.", "Active", true, true],
  ["Mahindra Scorpio N", "Mahindra", "Scorpio N", "Z8", "TN01AB1022", 2024, "SUV", "Diesel", "Manual", 7, 5, "Green", "2198 cc", "15 km/l", "RWD", [550, 4200, 27000, 90000, 7000, 18, 200, 450, 5, 5], "Booked", "Chennai, Tamil Nadu", "Chennai Central", "OMR", ["AC", "GPS", "Rear Camera", "Bluetooth", "Airbags"], "Rugged seven-seater SUV designed for comfortable highway travel.", "Active", true, true],
  ["Toyota Innova Hycross", "Toyota", "Innova Hycross", "VX Hybrid", "TN01AB1023", 2025, "MUV", "Hybrid", "Automatic", 7, 5, "White", "1987 cc", "23 km/l", "FWD", [700, 5500, 35000, 120000, 10000, 18, 200, 500, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Airport", "Chennai Central", ["AC", "GPS", "Rear Camera", "Cruise Control", "Airbags", "Bluetooth"], "Premium hybrid MUV offering spacious seating and efficient travel.", "Active", true, true],
  ["Tata Tiago EV", "Tata", "Tiago EV", "XZ Plus", "TN01AB1024", 2025, "Electric", "Electric", "Automatic", 5, 5, "Blue", "EV Motor", "250 km range", "FWD", [250, 2000, 13000, 42000, 4000, 8, 200, 250, 5, 5], "Available", "Chennai, Tamil Nadu", "T Nagar", "Chennai Airport", ["AC", "GPS", "Rear Camera", "Bluetooth", "Electric Charging"], "Compact electric vehicle for economical and eco-friendly city travel.", "Active", false, true],
  ["BYD Atto 3", "BYD", "Atto 3", "Premium", "TN01AB1025", 2025, "Electric SUV", "Electric", "Automatic", 5, 5, "Grey", "EV Motor", "420 km range", "FWD", [650, 5000, 32000, 110000, 10000, 15, 200, 500, 5, 5], "Available", "Chennai, Tamil Nadu", "Chennai Airport", "T Nagar", ["AC", "GPS", "Rear Camera", "Bluetooth", "Electric Charging"], "Premium electric SUV with modern technology and spacious interiors.", "Active", true, true],
];

const categoryMap = {
  "Luxury SUV": "Luxury",
  "Luxury Sedan": "Luxury",
  "Off-road SUV": "SUV",
  "Compact SUV": "SUV",
  Electric: "Electric Vehicle",
  "Electric SUV": "Electric Vehicle",
};
const featureMap = {
  AC: "Air Conditioning",
  GPS: "GPS Navigation",
  "360 Camera": "360 Camera",
};
const toSlug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const sampleVehicles = sampleRows.map((row, index) => {
  const [
    name, brand, model, variant, registration_number, manufacturing_year, sourceCategory,
    fuel_type, transmission, seating_capacity, number_of_doors, color, engineCapacity,
    mileageValue, drive_type, prices, status, vehicle_location, pickup_location,
    dropoff_location, sourceFeatures, description, insurance_status, featured, popular,
  ] = row;
  const [price_per_hour, price_per_day, price_per_week, price_per_month, security_deposit,
    extra_km_charge, included_daily_km, late_return_charge, discount_percentage, tax_percentage] = prices;

  return {
    name,
    brand,
    model,
    variant,
    registration_number,
    manufacturing_year: String(manufacturing_year),
    category: categoryMap[sourceCategory] || sourceCategory,
    fuel_type,
    transmission,
    seating_capacity: String(seating_capacity),
    number_of_doors: String(number_of_doors),
    engine_capacity: /^\d+/.test(engineCapacity) ? engineCapacity.match(/^\d+/)[0] : "",
    mileage: fuel_type === "Electric" ? "" : (/^\d+/.test(mileageValue) ? mileageValue.match(/^\d+/)[0] : ""),
    drive_type,
    color,
    air_conditioning: "Yes",
    price_per_hour: String(price_per_hour),
    price_per_day: String(price_per_day),
    price_per_week: String(price_per_week),
    price_per_month: String(price_per_month),
    security_deposit: String(security_deposit),
    extra_km_charge: String(extra_km_charge),
    included_daily_km: String(included_daily_km),
    late_return_charge: String(late_return_charge),
    discount_percentage: String(discount_percentage),
    tax_percentage: String(tax_percentage),
    status,
    vehicle_location,
    pickup_location,
    dropoff_location,
    insurance_status,
    short_description: description,
    description,
    slug: toSlug(`${brand}-${model}-${variant}`),
    meta_title: `${brand} ${model} rental | DriveNow`,
    meta_description: description,
    featured: featured ? "Yes" : "No",
    popular: popular ? "Yes" : "No",
    display_order: String(index + 1),
    publish_status: "Published",
    features: sourceFeatures
      .filter((feature) => feature !== "4WD")
      .map((feature) => featureMap[feature] || feature),
    images: [],
    documents: [],
  };
});

export default sampleVehicles;
