import React, { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { invoke } from '@forge/bridge';
import Button from '@atlaskit/button';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

function View() {
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const [squadOptions, setSquadOptions] = useState([
    { label: 'All Squads', value: '' },
  ]);
  const [selectedSquad, setSelectedSquad] = useState('');

  const [storiesData, setStoriesData] = useState({});
  const [bugsData, setBugsData] = useState({});
  const [weeklyBugsData, setWeeklyBugsData] = useState({});

  const [weeklyBugsCount, setWeeklyBugsCount] = useState(0);
  const [openBugsCount, setOpenBugsCount] = useState(0);
  const [closedBugsCount, setClosedBugsCount] = useState(0);
  const [totalOpenBugs, setTotalOpenBugs] = useState(0);

  // --------------------------------
  // Load squads ONCE
  // --------------------------------
  useEffect(() => {
    async function loadSquads() {
      try {
        console.log('Loading squads...');
        const res = await invoke('getSquadDropdownValues');

        if (!Array.isArray(res)) {
          console.error('Invalid squad response:', res);
          return;
        }

        const options = [
          { label: 'All Squads', value: '' },
          ...res.map(s => ({
            label: s.label,
            value: s.value,
          })),
        ];

        console.log('Squad options loaded:', options);
        setSquadOptions(options);
      } catch (e) {
        console.error('Squad load failed', e);
      }
    }

    loadSquads();
  }, []);

  // --------------------------------
  // Fetch data when squad CHANGES
  // --------------------------------
  useEffect(() => {
    if (squadOptions.length > 1) { // Wait for squads to load
      fetchAllData();
    }
  }, [selectedSquad]);

  async function fetchAllData() {
    setLoading(true);
    console.log('Fetching data for squad:', selectedSquad);

    try {
      const [stories, bugs, weekly] = await Promise.all([
        invoke('getDndpStoriesByStatus', { squad: selectedSquad }),
        invoke('getDndpBugsByStatus', { squad: selectedSquad }),
        invoke('getDndpWeeklyBugsByStatus', { squad: selectedSquad }),
      ]);

      console.log('Data fetched:', { stories, bugs, weekly });
      
      setStoriesData(stories || {});
      setBugsData(bugs || {});
      setWeeklyBugsData(weekly || {});
      calculateCards(bugs || {}, weekly || {});
      setLastUpdated(new Date());
    } catch (e) {
      console.error('Data fetch failed', e);
    } finally {
      setLoading(false);
    }
  }

  function calculateCards(bugs, weekly) {
    const weeklyTotal = Object.values(weekly).reduce((a, b) => a + b, 0);
    setWeeklyBugsCount(weeklyTotal);

    const closedStatuses = ['Closed', 'Done', 'Resolved'];
    let open = 0;
    let closed = 0;

    Object.entries(bugs).forEach(([status, count]) => {
      if (closedStatuses.includes(status)) {
        closed += count;
      } else {
        open += count;
      }
    });

    setOpenBugsCount(open);
    setClosedBugsCount(closed);
    setTotalOpenBugs(open);
  }

  const chartData = (data, label, color) => ({
    labels: Object.keys(data).length > 0 ? Object.keys(data) : ['No Data'],
    datasets: [
      {
        label,
        data: Object.keys(data).length > 0 ? Object.values(data) : [0],
        backgroundColor: color,
      },
    ],
  });

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: { 
        beginAtZero: true, 
        ticks: { 
          stepSize: 1,
          precision: 0
        } 
      },
    },
  };

  if (loading && squadOptions.length === 1) {
    return <div style={{ padding: 20, textAlign: 'center' }}>Loading squads...</div>;
  }

  return (
    <div style={{ padding: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2>DM20 Dashboard</h2>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* Squad dropdown */}
          <select
            value={selectedSquad}
            onChange={(e) => {
              setSelectedSquad(e.target.value);
            }}
            style={{
              width: 200,
              padding: 8,
              borderRadius: 4,
              border: '1px solid #ccc',
              backgroundColor: 'white',
            }}
          >
            {squadOptions.map(opt => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <Button appearance="primary" onClick={fetchAllData}>
            Refresh Data
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16, marginBottom: 24 }}>
        <StatCard title="Bugs Created This Week" value={weeklyBugsCount} />
        <StatCard title="Open Bugs" value={openBugsCount} color="#FF6B6B" />
        <StatCard title="Closed Bugs" value={closedBugsCount} color="#51CF66" />
        <StatCard title="Total Open Bugs" value={totalOpenBugs} color="#FF922B" />
      </div>

      {/* Charts */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: '1fr 1fr', 
        gap: 20, 
        marginTop: 20,
        minHeight: 400 
      }}>
        <div style={{ 
          height: 380, 
          background: '#fff', 
          padding: 16, 
          borderRadius: 8,
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h3 style={{ marginTop: 0 }}>DM20 Stories by Status</h3>
          <Bar 
            data={chartData(storiesData, 'Stories', 'rgba(54,162,235,0.6)')} 
            options={chartOptions} 
          />
          {Object.keys(storiesData).length === 0 && (
            <div style={{ textAlign: 'center', color: '#666', marginTop: 20 }}>
              No story data available
            </div>
          )}
        </div>

        <div style={{ 
          height: 380, 
          background: '#fff', 
          padding: 16, 
          borderRadius: 8,
          boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
        }}>
          <h3 style={{ marginTop: 0 }}>DM20 Bugs by Status</h3>
          <Bar 
            data={chartData(bugsData, 'Bugs', 'rgba(255,99,132,0.6)')} 
            options={chartOptions} 
          />
          {Object.keys(bugsData).length === 0 && (
            <div style={{ textAlign: 'center', color: '#666', marginTop: 20 }}>
              No bug data available
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div style={{ 
        marginTop: 24, 
        padding: 12, 
        fontSize: 12, 
        color: '#666',
        backgroundColor: '#f8f9fa',
        borderRadius: 4,
        borderLeft: '3px solid #0052CC'
      }}>
        <div>
          <strong>Selected Squad:</strong> {squadOptions.find(opt => opt.value === selectedSquad)?.label || 'All Squads'}
        </div>
        <div>
          <strong>Last updated:</strong> {lastUpdated.toLocaleDateString()} {lastUpdated.toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, color = '#1976D2' }) {
  return (
    <div style={{ 
      background: '#fff', 
      padding: 20, 
      borderRadius: 8, 
      textAlign: 'center',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
      borderTop: `4px solid ${color}`
    }}>
      <div style={{ 
        fontSize: 14, 
        color: '#666',
        marginBottom: 8 
      }}>
        {title}
      </div>
      <div style={{ 
        fontSize: 32, 
        fontWeight: 'bold',
        color: color 
      }}>
        {value}
      </div>
    </div>
  );
}

export default View;