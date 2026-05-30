import { useState } from "react";
import { Person } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserPlus, Pencil, Trash2, Check, X, Users } from "lucide-react";

interface Props {
  people: Person[];
  onAdd: (name: string) => void;
  onEdit: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

export function PeopleManager({ people, onAdd, onEdit, onDelete }: Props) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setNewName("");
  };

  const startEdit = (p: Person) => {
    setEditingId(p.id);
    setEditName(p.name);
  };

  const confirmEdit = () => {
    if (editingId && editName.trim()) {
      onEdit(editingId, editName.trim());
    }
    setEditingId(null);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Users className="h-5 w-5 text-primary" />
          Pessoas
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            placeholder="Nome da pessoa"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button onClick={handleAdd} size="icon" className="shrink-0">
            <UserPlus className="h-4 w-4" />
          </Button>
        </div>

        {people.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhuma pessoa cadastrada ainda.
          </p>
        )}

        <ul className="space-y-2">
          {people.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2"
            >
              {editingId === p.id ? (
                <>
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && confirmEdit()}
                    className="h-8"
                    autoFocus
                  />
                  <Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" onClick={confirmEdit}>
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" onClick={() => setEditingId(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm font-medium">{p.name}</span>
                  <Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" onClick={() => startEdit(p)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="icon" variant="ghost" className="shrink-0 h-8 w-8 text-destructive" onClick={() => onDelete(p.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
