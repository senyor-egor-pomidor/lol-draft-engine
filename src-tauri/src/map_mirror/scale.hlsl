struct Vertex {
    float4 position : SV_Position;
    float2 uv : TEXCOORD0;
};

Vertex vs(uint id : SV_VertexID) {
    // One oversized triangle, with the viewport covering [0,1] in both axes.
    Vertex v;
    v.uv = float2((id << 1) & 2, id & 2);
    v.position = float4(v.uv * float2(2, -2) + float2(-1, 1), 0, 1);
    return v;
}

Texture2D image : register(t0);
SamplerState linearClamp : register(s0);

float4 ps(Vertex v) : SV_Target {
    return float4(image.Sample(linearClamp, v.uv).rgb, 1);
}
