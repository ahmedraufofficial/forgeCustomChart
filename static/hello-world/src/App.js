import React, { useEffect, useState } from "react";
import { invoke } from "@forge/bridge";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

export default function App() {
  const [data, setData] = useState(null);
  const [view, setView] = useState("main"); // main | deliverable | epTotalTable
  const [drillKey, setDrillKey] = useState(null);
  const [capexDrillMonth, setCapexDrillMonth] = useState(null);
  const [issueKey] = useState("BT-1");

  // DNDP issues by status
  const [dndpStatusData, setDndpStatusData] = useState(null);

  // ---------------- FETCH BUDGET DATA ----------------
  useEffect(() => {
    const fetchData = async () => {
      const res = await invoke("getBudgetData", { issueKey });
      if (res && !res.error) {
        setData(res);
      } else {
        console.error(res?.error || "Failed to fetch data");
      }
    };
    fetchData();
  }, [issueKey]);

  // ---------------- FETCH DNDP ISSUES ----------------
  useEffect(() => {
    const fetchDndpData = async () => {
      const res = await invoke("getDndpIssuesByStatus");
      if (!res?.error) {
        setDndpStatusData(res);
      } else {
        console.error(res.error);
      }
    };
    fetchDndpData();
  }, []);

  if (!data) return <p style={{ textAlign: "center" }}>Loading...</p>;

  // ---------------- MAIN BUDGET ----------------
  const mainBudget = data.budgetData?.mainBudget || {};
  const mainLabels = Object.keys(mainBudget);
  const mainValues = Object.values(mainBudget);

  // ---------------- DELIVERABLE ----------------
  const deliverables = data.budgetData?.committedCostByDeliverable || [];
  const deliverableLabels = deliverables.map(d => d["Deliverable Name"]);
  const deliverableCommitted = deliverables.map(
    d => d["Committed Cost by Deliverable"]
  );
  const deliverableInvoiced = deliverables.map(
    d => d["Invoiced Cost by Deliverable"]
  );

  // ---------------- EP TOTAL TABLE ----------------
  const epTable = data.budgetData?.epTotalTable || [];

  // ---------------- ALLOCATION ----------------
  const allocationData = data.budgetData2?.allocation;
  const allocationChartData = allocationData
    ? {
        labels: allocationData.headers,
        datasets: [
          {
            label: `Allocation ${allocationData.year}`,
            data: allocationData.rows[0],
            backgroundColor: "rgba(255, 206, 86, 0.6)",
          },
        ],
      }
    : null;

  // ---------------- CAPEX / OPEX FORECAST ----------------
  const forecastData = data.budgetData2?.capexOpexForecast;
  const forecastHeaders = data.budgetData2?.xHeaders;
  const lastRow = forecastData
    ? forecastData.rows[forecastData.rows.length - 1]
    : [];

  const capexChartData = forecastData
    ? {
        labels: forecastData.headers,
        datasets: [
          {
            label: "CapEx / Opex Forecast",
            data: lastRow,
            backgroundColor: "rgba(75, 192, 192, 0.6)",
          },
        ],
      }
    : null;

  // ---------------- CAPEX DRILLDOWN ----------------
  let capexDrillData = null;
  if (capexDrillMonth !== null && forecastData) {
    capexDrillData = {
      labels: [],
      datasets: [
        {
          label: forecastData.headers[capexDrillMonth],
          data: [],
          backgroundColor: "rgba(153, 102, 255, 0.6)",
        },
      ],
    };

    forecastData.rows.forEach((row, i) => {
      const value = row[capexDrillMonth];
      const label = forecastHeaders?.[i]?.[1] || `Row ${i + 1}`;
      if (value !== "" && value !== null && value !== undefined) {
        capexDrillData.labels.push(label);
        capexDrillData.datasets[0].data.push(value);
      }
    });
  }

  // ---------------- DNDP STATUS CHART ----------------
  const dndpChartData = dndpStatusData
    ? {
        labels: Object.keys(dndpStatusData),
        datasets: [
          {
            label: "DNDP Issues by Status",
            data: Object.values(dndpStatusData),
            backgroundColor: [
              "rgba(54, 162, 235, 0.6)",
              "rgba(255, 206, 86, 0.6)",
              "rgba(75, 192, 192, 0.6)",
              "rgba(255, 99, 132, 0.6)",
            ],
          },
        ],
      }
    : null;

  // ---------------- CLICK HANDLERS ----------------
  const handleBarClick = (event, elements) => {
    if (!elements.length) return;
    const clickedLabel = mainLabels[elements[0].index];

    if (clickedLabel === "Budget") {
      setView("deliverable");
    } else {
      setDrillKey(clickedLabel);
      setView("epTotalTable");
    }
  };

  const handleCapexClick = (event, elements) => {
    if (!elements.length) return;
    setCapexDrillMonth(elements[0].index);
  };

  // ---------------- CHART OPTIONS ----------------
  const chartOptions = {
    responsive: true,
    plugins: {
      legend: { position: "top" },
      title: {
        display: true,
        text:
          view === "main"
            ? "Main Budget Overview"
            : view === "deliverable"
            ? "Committed vs Invoiced Cost by Deliverable"
            : `Breakdown of ${drillKey} by SG / Tranche`,
      },
    },
    onClick: view === "main" ? handleBarClick : undefined,
  };

  const capexChartOptions = {
    responsive: true,
    plugins: {
      legend: { position: "top" },
      title: {
        display: true,
        text:
          capexDrillMonth === null
            ? "CapEx / Opex Forecast (last row)"
            : `Breakdown for ${forecastData.headers[capexDrillMonth]}`,
      },
    },
    onClick: handleCapexClick,
  };

  // ---------------- RENDER ----------------
  return (
    <div style={{ width: "80%", margin: "auto", textAlign: "center" }}>
      {view !== "main" && (
        <button
          onClick={() => setView("main")}
          style={{
            marginBottom: "15px",
            padding: "6px 12px",
            cursor: "pointer",
            borderRadius: "5px",
            border: "1px solid #ccc",
            background: "#f2f2f2",
          }}
        >
          ← Back to Main Budget
        </button>
      )}

      <Bar
        data={
          view === "main"
            ? {
                labels: mainLabels,
                datasets: [
                  {
                    label: "Amount (AED)",
                    data: mainValues,
                    backgroundColor: "rgba(75, 192, 192, 0.6)",
                  },
                ],
              }
            : view === "deliverable"
            ? {
                labels: deliverableLabels,
                datasets: [
                  {
                    label: "Committed Cost",
                    data: deliverableCommitted,
                    backgroundColor: "rgba(54, 162, 235, 0.6)",
                  },
                  {
                    label: "Invoiced Cost",
                    data: deliverableInvoiced,
                    backgroundColor: "rgba(255, 99, 132, 0.6)",
                  },
                ],
              }
            : {
                labels: epTable.map(r => `SG ${r["SG/Tranche"]}`),
                datasets: [
                  {
                    label: drillKey,
                    data: epTable.map(r => r[drillKey] || 0),
                    backgroundColor: "rgba(153, 102, 255, 0.6)",
                  },
                ],
              }
        }
        options={chartOptions}
      />

      {allocationChartData && (
        <div style={{ marginTop: "50px" }}>
          <Bar
            data={allocationChartData}
            options={{
              responsive: true,
              plugins: {
                title: { display: true, text: "Allocation Chart" },
                legend: { display: false },
              },
            }}
          />
        </div>
      )}

      {capexChartData && (
        <div style={{ marginTop: "50px" }}>
          <Bar
            data={capexDrillData || capexChartData}
            options={capexChartOptions}
          />

          {capexDrillMonth !== null && (
            <button
              onClick={() => setCapexDrillMonth(null)}
              style={{ marginTop: "10px", padding: "6px 12px" }}
            >
              ← Back to CapEx / Opex Forecast
            </button>
          )}
        </div>
      )}

      {dndpChartData && (
        <div style={{ marginTop: "50px" }}>
          <Bar
            data={dndpChartData}
            options={{
              responsive: true,
              plugins: {
                title: {
                  display: true,
                  text: "DNDP Project – Issues by Status",
                },
                legend: { display: false },
              },
            }}
          />
        </div>
      )}
    </div>
  );
}
