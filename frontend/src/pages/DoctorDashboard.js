/**
 * Doctor dashboard - detailed view
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { predictionAPI } from '../services/api';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  LinearProgress,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { People, Assessment, TrendingUp } from '@mui/icons-material';

const DoctorDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPredictions();
  }, []);

  const loadPredictions = async () => {
  try {
    const response = await predictionAPI.list();
    // Handle paginated response
    const predictionsData = response.data.results || response.data || [];
    setPredictions(Array.isArray(predictionsData) ? predictionsData : []);
  } catch (error) {
    toast.error('Failed to load predictions');
    setPredictions([]);
  } finally {
    setLoading(false);
  }
};

  const stats = {
    totalPatients: new Set(predictions.map((p) => p.patient)).size,
    totalPredictions: predictions.length,
    criticalCases: predictions.filter((p) => p.risk_level === 'critical')
      .length,
  };

  if (loading) {
    return (
      <Container>
        <Box sx={{ py: 4 }}>
          <LinearProgress />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ py: 4 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4 }}>
          <Box>
            <Typography variant="h4" gutterBottom>
              Dr. {user?.first_name} {user?.last_name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Doctor Dashboard
            </Typography>
          </Box>
          <Button variant="outlined" onClick={logout}>
            Logout
          </Button>
        </Box>

        {/* Stats Cards */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <People sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
                  <Box>
                    <Typography variant="h4">{stats.totalPatients}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Total Patients
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Assessment
                    sx={{ fontSize: 40, color: 'success.main', mr: 2 }}
                  />
                  <Box>
                    <Typography variant="h4">
                      {stats.totalPredictions}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Total Assessments
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <TrendingUp
                    sx={{ fontSize: 40, color: 'error.main', mr: 2 }}
                  />
                  <Box>
                    <Typography variant="h4">{stats.criticalCases}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Critical Cases
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Recent Predictions */}
        <Paper>
          <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="h6">Recent Patient Assessments</Typography>
          </Box>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Patient</TableCell>
                  <TableCell>Disease</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell>Risk Level</TableCell>
                  <TableCell>Confidence</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {predictions.slice(0, 10).map((prediction) => (
                  <TableRow key={prediction.id}>
                    <TableCell>{prediction.patient_name || 'Unknown'}</TableCell>
                    <TableCell>
                      {prediction.disease_type.toUpperCase()}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={prediction.prediction_result}
                        size="small"
                        color={
                          prediction.prediction_result === 'positive'
                            ? 'error'
                            : 'success'
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={prediction.risk_level}
                        size="small"
                        color={
                          prediction.risk_level === 'critical'
                            ? 'error'
                            : prediction.risk_level === 'high'
                            ? 'warning'
                            : 'default'
                        }
                      />
                    </TableCell>
                    <TableCell>
                      {(prediction.confidence_score * 100).toFixed(1)}%
                    </TableCell>
                    <TableCell>
                      {new Date(prediction.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button size="small" variant="outlined" onClick={() => navigate(`/doctor/prediction/${prediction.id}`)}>
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {predictions.length === 0 && (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No patient assessments yet
              </Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </Container>
  );
};

export default DoctorDashboard;