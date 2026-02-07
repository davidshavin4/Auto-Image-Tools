import torch
import torch.onnx
from torchvision import models
import torch.nn as nn

# 1. Define or Import your model architecture
# Replace 'MyModelClass' with the actual class of your aligner model
# from my_models import AlignerModel 

def convert_to_onnx(pth_path, onnx_path, input_shape=(1, 3, 224, 224)):
    # 2. Initialize the model
    model = models.mobilenet_v3_small(pretrained=True)
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Sequential(
        nn.Linear(in_features, 128),
        nn.ReLU(),
        nn.Dropout(0.3),
        nn.Linear(128, 1)
    )
    
    # 3. Load the weights (.pth file)
    # Use map_location=torch.device('cpu') if you don't have a GPU available
    state_dict = torch.load(pth_path, map_location=torch.device('cpu'))
    
    # If the model was saved using DataParallel, you might need to strip 'module.' prefixes
    # from list(state_dict.keys()): state_dict[k.replace('module.', '')] = state_dict.pop(k)
    
    model.load_state_dict(state_dict)
    model.eval()  # Set to evaluation mode (important for Dropout/BatchNorm)

    # 4. Create dummy input
    # This defines the input size the ONNX graph will expect
    dummy_input = torch.randn(*input_shape)

    # 5. Export to ONNX
    print(f"Exporting model to {onnx_path}...")
    torch.onnx.export(
        model,               # The model to be exported
        dummy_input,         # A representative input tensor
        onnx_path,           # Where to save the file
        export_params=True,  # Store the trained parameter weights inside the model file
        opset_version=14,    # Opset 14+ is recommended for modern VFMs/transformers
        do_constant_folding=True,  # Whether to execute constant folding for optimization
        input_names=['input'],     # Name for the input layer
        output_names=['output'],    # Name for the output layer
        dynamic_axes={'input': {0: 'batch_size'}, 'output': {0: 'batch_size'}} # Allow variable batch sizes
    )
    print("Export complete.")

if __name__ == "__main__":
    PTH_FILE = "checkpoints/model_epoch_050.pt"
    ONNX_FILE = "checkpoints/image_rotator.onnx"
    # Adjust input_shape to match your model's expected input (e.g., [Batch, Channels, H, W])
    convert_to_onnx(PTH_FILE, ONNX_FILE, input_shape=(1, 3, 224, 224))