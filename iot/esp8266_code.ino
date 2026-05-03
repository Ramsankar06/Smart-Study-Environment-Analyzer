#include <Wire.h>
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <Adafruit_BMP280.h>
#include <Adafruit_ADS1X15.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// WiFi details
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// FastAPI endpoint. Use your computer IP address, not localhost.
// Example: http://192.168.1.10:8000/predict
const char* API_URL = "http://YOUR_COMPUTER_IP:8000/predict";

// OLED settings for a 0.96 inch I2C OLED display.
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
Adafruit_BMP280 bmp;
Adafruit_ADS1115 ads;

// ESP8266 has only one analog pin. ADS1115 gives us 4 analog channels.
// ADS1115 channels:
// A0 -> MQ135 air quality sensor analog output
// A1 -> LDR module analog output
// A2 -> Microphone module analog output
const int AIR_CHANNEL = 0;
const int LIGHT_CHANNEL = 1;
const int NOISE_CHANNEL = 2;

unsigned long lastSendTime = 0;
const unsigned long SEND_INTERVAL_MS = 5000;

void setup() {
  Serial.begin(115200);
  Wire.begin(D2, D1); // SDA = D2, SCL = D1 on many NodeMCU boards

  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED not found");
    while (true) {
      delay(1000);
    }
  }

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("Starting...");
  display.display();

  if (!bmp.begin(0x76)) {
    Serial.println("BMP280 not found at 0x76. Trying 0x77...");
    if (!bmp.begin(0x77)) {
      Serial.println("BMP280 not found");
      while (true) {
        delay(1000);
      }
    }
  }

  if (!ads.begin()) {
    Serial.println("ADS1115 not found");
    while (true) {
      delay(1000);
    }
  }

  ads.setGain(GAIN_ONE);
  connectToWiFi();
}

void loop() {
  float temperature = bmp.readTemperature();
  float airQuality = readSensorIndex(AIR_CHANNEL);
  float light = readSensorIndex(LIGHT_CHANNEL);
  float noise = readSensorIndex(NOISE_CHANNEL);

  showOnDisplay(temperature, noise, light, airQuality);

  if (millis() - lastSendTime >= SEND_INTERVAL_MS) {
    sendToApi(temperature, noise, light, airQuality);
    lastSendTime = millis();
  }

  delay(250);
}

void connectToWiFi() {
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("Connecting WiFi");
  display.display();

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("Connected. IP: ");
  Serial.println(WiFi.localIP());
}

float readSensorIndex(int channel) {
  int16_t rawValue = ads.readADC_SingleEnded(channel);
  float sensorIndex = (rawValue / 32767.0) * 1023.0;
  return constrain(sensorIndex, 0, 1023);
}

void showOnDisplay(float temperature, float noise, float light, float airQuality) {
  display.clearDisplay();
  display.setCursor(0, 0);
  display.print("Temp: ");
  display.print(temperature, 1);
  display.println(" C");

  display.print("Noise: ");
  display.print(noise, 0);
  display.println(" idx");

  display.print("Light: ");
  display.print(light, 0);
  display.println(" idx");

  display.print("Air: ");
  display.print(airQuality, 0);
  display.println(" idx");

  display.print("WiFi: ");
  display.println(WiFi.status() == WL_CONNECTED ? "OK" : "OFF");
  display.display();
}

void sendToApi(float temperature, float noise, float light, float airQuality) {
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
  }

  WiFiClient client;
  HTTPClient http;

  String json = "{";
  json += "\"temperature\":" + String(temperature, 2) + ",";
  json += "\"noise\":" + String(noise, 3) + ",";
  json += "\"light\":" + String(light, 3) + ",";
  json += "\"air_quality\":" + String(airQuality, 3);
  json += "}";

  http.begin(client, API_URL);
  http.addHeader("Content-Type", "application/json");

  int responseCode = http.POST(json);
  Serial.print("POST response: ");
  Serial.println(responseCode);
  Serial.println(json);

  http.end();
}
