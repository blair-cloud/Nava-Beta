import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2, Plus, Save, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface Room {
  id: string;
  name: string;
  capacity: number | null;
  router_ip: string | null;
}

const ManageRooms: React.FC = () => {
  const { toast } = useToast();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [editingRoom, setEditingRoom] = useState<string | null>(null);
  const [newRoom, setNewRoom] = useState({ name: '', capacity: '', router_ip: '' });
  const [showAddForm, setShowAddForm] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    try {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .order('name');

      if (error) throw error;
      setRooms(data || []);
    } catch (error) {
      console.error('Error fetching rooms:', error);
      toast({
        title: "Error",
        description: "Failed to load rooms.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRoom = async (roomId: string, updates: Partial<Room>) => {
    try {
      const { error } = await supabase
        .from('rooms')
        .update(updates)
        .eq('id', roomId);

      if (error) throw error;

      setRooms(prev => prev.map(room => 
        room.id === roomId ? { ...room, ...updates } : room
      ));
      setEditingRoom(null);

      toast({
        title: "Success",
        description: "Room updated successfully."
      });
    } catch (error) {
      console.error('Error updating room:', error);
      toast({
        title: "Error",
        description: "Failed to update room.",
        variant: "destructive"
      });
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Are you sure you want to delete this room?')) return;

    try {
      const { error } = await supabase
        .from('rooms')
        .delete()
        .eq('id', roomId);

      if (error) throw error;

      setRooms(prev => prev.filter(room => room.id !== roomId));

      toast({
        title: "Success",
        description: "Room deleted successfully."
      });
    } catch (error) {
      console.error('Error deleting room:', error);
      toast({
        title: "Error",
        description: "Failed to delete room.",
        variant: "destructive"
      });
    }
  };

  const handleAddRoom = async () => {
    if (!newRoom.name.trim()) {
      toast({
        title: "Error",
        description: "Room name is required.",
        variant: "destructive"
      });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('rooms')
        .insert({
          name: newRoom.name.trim(),
          capacity: newRoom.capacity ? parseInt(newRoom.capacity) : null,
          router_ip: newRoom.router_ip.trim() || null
        })
        .select()
        .single();

      if (error) throw error;

      setRooms(prev => [...prev, data]);
      setNewRoom({ name: '', capacity: '', router_ip: '' });
      setShowAddForm(false);

      toast({
        title: "Success",
        description: "Room added successfully."
      });
    } catch (error) {
      console.error('Error adding room:', error);
      toast({
        title: "Error",
        description: "Failed to add room.",
        variant: "destructive"
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Manage Rooms</CardTitle>
              <CardDescription>
                Create, update, and delete room information including capacity and router IP addresses for device counting.
              </CardDescription>
            </div>
            <Button onClick={() => setShowAddForm(true)} disabled={showAddForm}>
              <Plus className="w-4 h-4 mr-2" />
              Add Room
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showAddForm && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-lg">Add New Room</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div>
                    <label className="text-sm font-medium">Room Name *</label>
                    <Input
                      placeholder="e.g., KARONGI"
                      value={newRoom.name}
                      onChange={(e) => setNewRoom(prev => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Capacity</label>
                    <Input
                      type="number"
                      placeholder="e.g., 30"
                      value={newRoom.capacity}
                      onChange={(e) => setNewRoom(prev => ({ ...prev, capacity: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Router IP Address</label>
                    <Input
                      placeholder="e.g., 192.168.1.10"
                      value={newRoom.router_ip}
                      onChange={(e) => setNewRoom(prev => ({ ...prev, router_ip: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleAddRoom}>
                    <Save className="w-4 h-4 mr-2" />
                    Save Room
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setShowAddForm(false);
                      setNewRoom({ name: '', capacity: '', router_ip: '' });
                    }}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Room Name</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Router IP Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rooms.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No rooms found. Add your first room to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  rooms.map((room) => (
                    <TableRow key={room.id}>
                      <TableCell>
                        {editingRoom === room.id ? (
                          <Input
                            defaultValue={room.name}
                            onBlur={(e) => handleSaveRoom(room.id, { name: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSaveRoom(room.id, { name: e.currentTarget.value });
                              }
                            }}
                          />
                        ) : (
                          <span className="font-medium">{room.name}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {editingRoom === room.id ? (
                          <Input
                            type="number"
                            defaultValue={room.capacity?.toString() || ''}
                            onBlur={(e) => handleSaveRoom(room.id, { 
                              capacity: e.target.value ? parseInt(e.target.value) : null 
                            })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSaveRoom(room.id, { 
                                  capacity: e.currentTarget.value ? parseInt(e.currentTarget.value) : null 
                                });
                              }
                            }}
                          />
                        ) : (
                          <span>{room.capacity || 'Not set'}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {editingRoom === room.id ? (
                          <Input
                            defaultValue={room.router_ip || ''}
                            onBlur={(e) => handleSaveRoom(room.id, { router_ip: e.target.value || null })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSaveRoom(room.id, { router_ip: e.currentTarget.value || null });
                              }
                            }}
                          />
                        ) : (
                          <span className="font-mono text-sm">{room.router_ip || 'Not set'}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={room.capacity && room.router_ip ? 'default' : 'secondary'}>
                          {room.capacity && room.router_ip ? 'Complete' : 'Incomplete'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingRoom(editingRoom === room.id ? null : room.id)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDeleteRoom(room.id)}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-6 p-4 bg-muted/50 rounded-lg">
            <h4 className="font-medium mb-2">Router IP Integration Guide</h4>
            <p className="text-sm text-muted-foreground mb-2">
              The Router IP addresses are critical for the device counting script. Here's how the integration works:
            </p>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
              <li><strong>Step 1:</strong> Each room's router IP is stored in this table</li>
              <li><strong>Step 2:</strong> A Python script (network_poller.py) runs continuously on your server</li>
              <li><strong>Step 3:</strong> The script queries each router using SNMP/SSH to get device counts</li>
              <li><strong>Step 4:</strong> Device counts are sent via POST to /api/network-data</li>
              <li><strong>Step 5:</strong> Real-time updates are pushed to all connected clients</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ManageRooms;