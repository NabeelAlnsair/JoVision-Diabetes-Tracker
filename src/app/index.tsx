import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {ActivityIndicator,Alert,Button,FlatList,Modal,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Reading } from "../types/Reading";
import { formatDate, getStatus } from "../utils/helpers";

const STORAGE_KEY = "diabetes_readings";
const CHART_WIDTH = 220;
const API_URL = "http://10.0.2.2:5000/assess";

type AssessmentResult = {
  risk_level: "Low" | "Moderate" | "High";
  mean: number;
  std_dev: number;
  high_percentage: number;
  low_percentage: number;
  explanation: string;
  recommendation: string;
};

export default function HomeScreen() {
  const [reading, setReading] = useState("");
  const [readings, setReadings] = useState<Reading[]>([]);
  const [assessmentLoading, setAssessmentLoading] = useState(false);
  const [assessmentVisible, setAssessmentVisible] = useState(false);
  const [assessmentResult, setAssessmentResult] = useState<AssessmentResult | null>(null);

  useEffect(() => {
    loadReadings();
  }, []);

  useEffect(() => {
    saveReadings();
  }, [readings]);

  const loadReadings = async () => {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        setReadings(JSON.parse(data));
      }
    } catch (error) {
      console.log(error);
    }
  };

  const saveReadings = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(readings));
    } catch (error) {
      console.log(error);
    }
  };

  const addReading = () => {
    const value = Number(reading);

    if (isNaN(value) || value < 20 || value > 600) {
      Alert.alert("Invalid Reading", "Please enter a value between 20 and 600.");
      return;
    }

    const newReading: Reading = {
      id: Date.now().toString(),
      value,
      timestamp: new Date().toISOString(),
    };

    setReadings([newReading, ...readings]);
    setReading("");
  };

  const deleteReading = (id: string) => {
    setReadings(readings.filter((item) => item.id !== id));
  };

  const clearAll = () => {
    Alert.alert("Clear All", "Are you sure you want to delete all readings?", [
      { text: "Cancel", style: "cancel" },
      { text: "Yes", onPress: () => setReadings([]) },
    ]);
  };

  const handleAssessment = async () => {
    if (readings.length === 0) {
      Alert.alert("No readings", "Add at least one reading first.");
      return;
    }

    try {
      setAssessmentLoading(true);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          readings: readings.map((item) => item.value),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Assessment failed.");
      }

      setAssessmentResult(data);
      setAssessmentVisible(true);
    } catch (error: any) {
      Alert.alert("Error", error.message || "Could not get assessment.");
    } finally {
      setAssessmentLoading(false);
    }
  };

  const total = readings.length;

  const average =
    total === 0
      ? 0
      : (readings.reduce((sum, item) => sum + item.value, 0) / total).toFixed(1);

  const latest = total === 0 ? "-" : readings[0].value;
  const highest = total === 0 ? "-" : Math.max(...readings.map((r) => r.value));
  const lowest = total === 0 ? "-" : Math.min(...readings.map((r) => r.value));
  const highCount = readings.filter((r) => r.value > 180).length;
  const lowCount = readings.filter((r) => r.value < 70).length;
  const normalCount = readings.filter((r) => r.value >= 70 && r.value <= 180).length;
  const normalPercentage = total === 0 ? 0 : ((normalCount / total) * 100).toFixed(1);
  const lastSevenReadings = readings.slice(0, 7).reverse();
  const maxChartValue = Math.max(...lastSevenReadings.map((r) => r.value), 1);
  const riskColor = (risk: string) => {
    if (risk === "High") return "#ef4444";
    if (risk === "Moderate") return "#f97316";
    return "#22c55e";
  };

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={readings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Diabetes Tracker</Text>

            <TextInput
              style={styles.input}
              placeholder="Enter mg/dL reading"
              keyboardType="numeric"
              value={reading}
              onChangeText={setReading}
            />

            <Button title="Submit" onPress={addReading} />

            <View style={styles.summary}>
              <Text>Total: {total}</Text>
              <Text>Average: {average}</Text>
              <Text>Latest: {latest}</Text>
            </View>

            <View style={styles.statistics}>
              <Text>Highest: {highest}</Text>
              <Text>Lowest: {lowest}</Text>
              <Text>High Readings: {highCount}</Text>
              <Text>Low Readings: {lowCount}</Text>
              <Text>Normal: {normalPercentage}%</Text>
            </View>

            <View style={styles.chartSection}>
              <Text style={styles.sectionTitle}>Last 7 Readings</Text>

              {lastSevenReadings.length === 0 ? (
                <Text style={styles.emptyChart}>No readings yet</Text>
              ) : (
                <View style={styles.chartContainer}>
                  {lastSevenReadings.map((item) => {
                    const status = getStatus(item.value);
                    const barWidth = (item.value / maxChartValue) * CHART_WIDTH;

                    return (
                      <View key={item.id} style={styles.chartRow}>
                        <Text style={styles.chartLabel}>{item.value}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.bar,
                              {
                                width: barWidth,
                                backgroundColor: status.color,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.buttonSpace}>
              <Button
                title={assessmentLoading ? "Loading..." : "Get AI Assessment"}
                onPress={handleAssessment}
                disabled={assessmentLoading}
              />
            </View>

            {assessmentLoading && <ActivityIndicator size="large" color="#2563eb" />}

            <View style={styles.clearButton}>
              <Button title="Clear All" color="red" onPress={clearAll} />
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const status = getStatus(item.value);

          return (
            <View style={styles.card}>
              <View>
                <Text style={styles.value}>{item.value} mg/dL</Text>
                <Text>{formatDate(item.timestamp)}</Text>
              </View>

              <View style={{ alignItems: "flex-end" }}>
                <View
                  style={[
                    styles.badge,
                    {
                      backgroundColor: status.color,
                    },
                  ]}
                >
                  <Text style={styles.badgeText}>{status.text}</Text>
                </View>

                <Button title="Delete" onPress={() => deleteReading(item.id)} />
              </View>
            </View>
          );
        }}
      />

      <Modal
        visible={assessmentVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAssessmentVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView>
              <Text
                style={[
                  styles.modalRisk,
                  { color: assessmentResult ? riskColor(assessmentResult.risk_level) : "#111" },
                ]}
              >
                {assessmentResult?.risk_level}
              </Text>

              <Text style={styles.modalLine}>Mean: {assessmentResult?.mean}</Text>
              <Text style={styles.modalLine}>Standard Deviation: {assessmentResult?.std_dev}</Text>
              <Text style={styles.modalLine}>
                High %: {assessmentResult?.high_percentage}
              </Text>
              <Text style={styles.modalLine}>
                Low %: {assessmentResult?.low_percentage}
              </Text>

              <Text style={styles.modalText}>{assessmentResult?.explanation}</Text>
              <Text style={styles.modalText}>{assessmentResult?.recommendation}</Text>

              <View style={styles.modalButton}>
                <Button title="Close" onPress={() => setAssessmentVisible(false)} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: "#999",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  summary: {
    marginVertical: 20,
    gap: 5,
  },
  statistics: {
    marginBottom: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    gap: 5,
  },
  chartSection: {
    marginBottom: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 12,
  },
  emptyChart: {
    color: "#666",
  },
  chartContainer: {
    gap: 10,
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chartLabel: {
    width: 40,
    fontWeight: "bold",
  },
  barTrack: {
    width: CHART_WIDTH,
    height: 14,
    backgroundColor: "#e5e7eb",
    borderRadius: 999,
    overflow: "hidden",
  },
  bar: {
    height: "100%",
    borderRadius: 999,
  },
  buttonSpace: {
    marginBottom: 12,
  },
  clearButton: {
    marginBottom: 12,
  },
  card: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  value: {
    fontSize: 18,
    fontWeight: "bold",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
    marginBottom: 10,
  },
  badgeText: {
    color: "#fff",
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    maxHeight: "80%",
  },
  modalRisk: {
    fontSize: 28,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 16,
  },
  modalLine: {
    fontSize: 16,
    marginBottom: 8,
  },
  modalText: {
    fontSize: 15,
    marginTop: 10,
    lineHeight: 22,
  },
  modalButton: {
    marginTop: 20,
  },
});