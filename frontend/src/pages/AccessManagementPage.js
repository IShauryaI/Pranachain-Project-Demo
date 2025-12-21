import React, { useState, useEffect } from 'react';
import { accessAPI } from '../services/api';
import toast from 'react-hot-toast';
import {
  Container,
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  IconButton,
  Chip,
  Alert,
  Divider,
} from '@mui/material';
import {
  PersonAdd,
  Delete,
  Lock,
  LockOpen,
} from '@mui/icons-material';

const AccessManagementPage = () => {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [doctorEmail, setDoctorEmail] = useState('');
  const [granting, setGranting] = useState(false);

  useEffect(() => {
    loadAccessList();
  }, []);

  const loadAccessList = async () => {
    try {
      const response = await accessAPI.list();
      setDoctors(response.data.doctors || []);
    } catch (error) {
      console.error('Load access list error:', error);
      toast.error('Failed to load access list');
      setDoctors([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = () => {
    setDialogOpen(true);
    setDoctorEmail('');
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setDoctorEmail('');
  };

  const handleGrantAccess = async () => {
    if (!doctorEmail || !doctorEmail.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }

    setGranting(true);

    try {
      const response = await accessAPI.grant({
        doctor_email: doctorEmail,
      });

      toast.success(response.data.message);
      handleCloseDialog();
      loadAccessList();
    } catch (error) {
      console.error('Grant access error:', error);
      const errorMsg = error.response?.data?.error || 'Failed to grant access';
      toast.error(errorMsg);
    } finally {
      setGranting(false);
    }
  };

  const handleRevokeAccess = async (doctor) => {
    if (!window.confirm(`Are you sure you want to revoke access from Dr. ${doctor.name}?`)) {
      return;
    }

    try {
      const response = await accessAPI.revoke({
        doctor_email: doctor.email,
      });

      toast.success(response.data.message);
      loadAccessList();
    } catch (error) {
      console.error('Revoke access error:', error);
      toast.error('Failed to revoke access');
    }
  };

  if (loading) {
    return (
      <Container maxWidth="md">
        <Box sx={{ py: 4, textAlign: 'center' }}>
          <Typography>Loading access list...</Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ py: 4 }}>
        {/* Header */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
            Access Management
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Control which doctors can view your health predictions
          </Typography>
        </Box>

        {/* Info Alert */}
        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="body2">
            <strong>Blockchain Security:</strong> All access grants and revocations are recorded
            on an immutable blockchain, ensuring complete transparency and tamper-proof audit trails.
          </Typography>
        </Alert>

        {/* Grant Access Button */}
        <Box sx={{ mb: 3 }}>
          <Button
            variant="contained"
            size="large"
            startIcon={<PersonAdd />}
            onClick={handleOpenDialog}
            sx={{
              textTransform: 'none',
              px: 3,
              py: 1.5,
              fontWeight: 600,
            }}
          >
            Grant Access to Doctor
          </Button>
        </Box>

        {/* Doctors List */}
        <Paper elevation={2}>
          <Box
            sx={{
              p: 2,
              backgroundColor: 'primary.main',
              color: 'white',
              borderTopLeftRadius: 4,
              borderTopRightRadius: 4,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Lock sx={{ mr: 1 }} />
              <Typography variant="h6">
                Doctors with Access ({doctors.length})
              </Typography>
            </Box>
          </Box>

          {doctors.length === 0 ? (
            <Box sx={{ p: 6, textAlign: 'center' }}>
              <LockOpen sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                No Shared Access
              </Typography>
              <Typography variant="body2" color="text.secondary">
                You haven't granted access to any doctors yet.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Click "Grant Access to Doctor" to share your predictions.
              </Typography>
            </Box>
          ) : (
            <List>
              {doctors.map((doctor, index) => (
                <React.Fragment key={doctor.id}>
                  <ListItem
                    sx={{
                      py: 2,
                      '&:hover': {
                        backgroundColor: 'rgba(0, 0, 0, 0.02)',
                      },
                    }}
                  >
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="body1" sx={{ fontWeight: 600 }}>
                            Dr. {doctor.name}
                          </Typography>
                          <Chip
                            label="Active"
                            size="small"
                            color="success"
                            sx={{ height: 20 }}
                          />
                        </Box>
                      }
                      secondary={
                        <Typography variant="body2" color="text.secondary">
                          {doctor.email}
                        </Typography>
                      }
                    />
                    <ListItemSecondaryAction>
                      <IconButton
                        edge="end"
                        color="error"
                        onClick={() => handleRevokeAccess(doctor)}
                        sx={{
                          '&:hover': {
                            backgroundColor: 'error.light',
                          },
                        }}
                      >
                        <Delete />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                  {index < doctors.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          )}
        </Paper>

        {/* Grant Access Dialog */}
        <Dialog
          open={dialogOpen}
          onClose={handleCloseDialog}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Grant Doctor Access
            </Typography>
          </DialogTitle>

          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Enter the doctor's email address to grant them access to all your health predictions.
              This action will be recorded on the blockchain.
            </Typography>

            <TextField
              fullWidth
              label="Doctor's Email Address"
              type="email"
              value={doctorEmail}
              onChange={(e) => setDoctorEmail(e.target.value)}
              placeholder="doctor@hospital.com"
              autoFocus
              variant="outlined"
            />
          </DialogContent>

          <DialogActions sx={{ p: 3, pt: 2 }}>
            <Button
              onClick={handleCloseDialog}
              sx={{ textTransform: 'none' }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleGrantAccess}
              variant="contained"
              disabled={granting || !doctorEmail}
              sx={{
                textTransform: 'none',
                px: 3,
              }}
            >
              {granting ? 'Granting...' : 'Grant Access'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
};

export default AccessManagementPage;